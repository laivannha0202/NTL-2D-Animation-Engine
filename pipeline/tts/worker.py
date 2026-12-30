"""Long-lived TTS / ASR worker. JSON lines on stdin/stdout; everything libraries print goes to stderr.

One process has one role (--role tts in tts-venv, --role asr in asr-venv) and loads its model once.
"""
import argparse
import hashlib
import json
import os
import socket
import sys
import time
import wave

# The protocol keeps the real stdout; fd 1 is pointed at stderr so that neither Python nor
# native code can corrupt the message stream.
OUT = os.fdopen(os.dup(1), "w", encoding="utf-8", newline="\n")
os.dup2(2, 1)
sys.stdout = sys.stderr


def block_network():
    """Refuse every non-local connection in this process: offline must not depend on library flags."""
    def local(address):
        if not isinstance(address, tuple):
            return True  # AF_UNIX path
        return str(address[0]) in ("127.0.0.1", "::1", "localhost", "")

    real_connect, real_connect_ex, real_resolve = socket.socket.connect, socket.socket.connect_ex, socket.getaddrinfo

    def refuse(target):
        raise OSError(f"NTL_OFFLINE: kết nối mạng bị chặn ({target!r})")

    socket.socket.connect = lambda self, a: real_connect(self, a) if local(a) else refuse(a)
    socket.socket.connect_ex = lambda self, a: real_connect_ex(self, a) if local(a) else refuse(a)
    socket.getaddrinfo = lambda host, *a, **k: real_resolve(host, *a, **k) if host in (None, "localhost", "127.0.0.1", "::1") else refuse(host)


def peak_rss():
    """Peak resident memory of this process in bytes."""
    if os.name == "nt":
        import ctypes
        from ctypes import wintypes

        class Counters(ctypes.Structure):
            _fields_ = [("cb", wintypes.DWORD), ("faults", wintypes.DWORD)] + [(n, ctypes.c_size_t) for n in (
                "PeakWorkingSetSize", "WorkingSetSize", "a", "b", "c", "d", "PagefileUsage", "PeakPagefileUsage")]

        c = Counters()
        c.cb = ctypes.sizeof(c)
        kernel = ctypes.windll.kernel32
        kernel.GetCurrentProcess.restype = wintypes.HANDLE
        ctypes.windll.psapi.GetProcessMemoryInfo(wintypes.HANDLE(kernel.GetCurrentProcess()), ctypes.byref(c), c.cb)
        return c.PeakWorkingSetSize
    import resource
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return peak if sys.platform == "darwin" else peak * 1024


def trim_edges(wav, rate, lead=0.03, tail=0.08):
    """Cut model silence at both ends so that pauses belong to the timeline alone."""
    import numpy as np
    hop = rate // 200
    if len(wav) < hop:
        return wav
    frames = wav[: len(wav) // hop * hop].reshape(-1, hop)
    rms = np.sqrt((frames.astype(np.float64) ** 2).mean(axis=1))
    loud = np.flatnonzero(rms > max(rms.max() * 0.006, 1e-4))  # about -44 dB below the loudest 5 ms
    if not loud.size:
        return wav[:0]
    a = max(0, loud[0] * hop - int(lead * rate))
    b = min(len(wav), (loud[-1] + 1) * hop + int(tail * rate))
    out = wav[a:b].copy()
    fade = min(rate // 200, len(out) // 2)
    ramp = np.linspace(0.0, 1.0, fade, dtype=out.dtype)
    out[:fade] *= ramp
    out[-fade:] *= ramp[::-1]
    return out


def write_wav(path, wav, rate):
    import numpy as np
    pcm = (np.clip(wav, -1.0, 1.0) * 32767.0).round().astype("<i2")
    tmp = f"{path}.{os.getpid()}.tmp"
    with wave.open(tmp, "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes(pcm.tobytes())
    os.replace(tmp, path)
    return len(pcm)


class Unavailable(RuntimeError):
    """A device this environment cannot offer: an expected answer, not a crash (no traceback)."""


class Tts:
    def __init__(self, args):
        if args.device == "cuda":
            # Ask quietly before any heavy import: a CPU-only environment has no torch.
            from importlib.util import find_spec
            if find_spec("torch") is None:
                raise Unavailable("môi trường Python không có torch (chỉ chạy CPU)")
        from importlib.metadata import version
        import numpy as np
        import onnxruntime
        from vieneu.v3turbo import V3TurboVieNeuTTS
        self.np = np
        self.device = args.device
        common = dict(backbone_repo=args.repo, precision="fp32")
        if args.device == "cuda":
            import torch
            if not torch.cuda.is_available():
                raise Unavailable("torch không thấy GPU CUDA nào")
            self.torch = torch
            self.model = V3TurboVieNeuTTS(device="cuda", backend="pytorch", max_batch_size=args.batch, **common)
        else:
            self.torch = None
            self.model = V3TurboVieNeuTTS(device="cpu", backend="onnx", threads=args.threads, **common)
        self.versions = {"vieneu": version("vieneu"), "onnxruntime": onnxruntime.__version__, "sea-g2p": version("sea-g2p")}

    def info(self, request):
        preset = self.model.get_preset_voice(request["preset"])
        digest = hashlib.sha256()
        digest.update(self.np.asarray(preset["speaker_emb"], dtype="<f4").tobytes())
        digest.update(self.np.asarray(preset["codes"], dtype="<i8").tobytes())
        out = {"backend": "pytorch-cuda" if self.torch else "onnx-cpu", "versions": self.versions,
               "presetSha256": digest.hexdigest(), "threads": getattr(self.model.engine, "ort_intra_op_threads", None)}
        if self.torch:
            out["gpu"] = {"name": self.torch.cuda.get_device_name(0), "vramBytes": self.torch.cuda.get_device_properties(0).total_memory}
            # A device only counts after the real model has produced sound on it.
            out["probeSamples"] = int(len(self.synthesise("Kiểm tra thiết bị.", request["preset"], request["params"])))
        return out

    def synthesise(self, text, preset, params):
        seed = int(params["seed"])
        self.np.random.seed(seed)  # the ONNX engine samples with numpy's global generator
        if self.torch:
            self.torch.manual_seed(seed)
        sampling = {k: params[k] for k in ("temperature", "top_k", "top_p", "repetition_penalty")}
        return self.model.infer(text, voice=preset, apply_watermark=False, **sampling)

    def speak(self, request):
        start = time.perf_counter()
        wav = self.np.asarray(self.synthesise(request["text"], request["preset"], request["params"]), dtype=self.np.float32)
        rate = self.model.sample_rate
        if rate != 48000:
            import soxr
            wav = soxr.resample(wav, rate, 48000).astype(self.np.float32)
        wav = trim_edges(wav, 48000)
        peak = float(self.np.abs(wav).max()) if len(wav) else 0.0
        if peak > 0.97:
            wav = wav * (0.97 / peak)
        samples = write_wav(request["out"], wav, 48000)
        return {"samples": samples, "computeSeconds": time.perf_counter() - start}

    def first_audio(self, request):
        """Seconds until the streaming path yields its first audio (benchmark only)."""
        self.np.random.seed(int(request["params"]["seed"]))
        start = time.perf_counter()
        stream = self.model.infer_stream(request["text"], voice=request["preset"], apply_watermark=False)
        next(iter(stream))
        first = time.perf_counter() - start
        stream.close()
        return {"firstAudioSeconds": first}


class Asr:
    KEEP = 8  # encoded clips kept: hearing and aligning the same file must encode it once

    def __init__(self, args):
        from collections import OrderedDict
        from importlib.metadata import version
        from faster_whisper import WhisperModel
        compute = args.compute or ("float16" if args.device == "cuda" else "int8")
        self.model = WhisperModel(args.repo, device=args.device, compute_type=compute,
                                  cpu_threads=args.threads or 6, local_files_only=args.offline)
        self.compute = compute
        self.beam = args.beam
        self.clips = OrderedDict()
        self.versions = {"faster-whisper": version("faster-whisper"), "ctranslate2": version("ctranslate2")}

    def info(self, request):
        return {"backend": f"faster-whisper-{self.model.model.device}-{self.compute}", "beam": self.beam, "versions": self.versions}

    def tokenizer(self):
        from faster_whisper.tokenizer import Tokenizer
        return Tokenizer(self.model.hf_tokenizer, self.model.model.is_multilingual, task="transcribe", language="vi")

    def encode(self, file):
        """Features, encoder output and what the decoder hears, once per file version."""
        from faster_whisper.audio import decode_audio, pad_or_trim
        stat = os.stat(file)
        key = (file, stat.st_mtime_ns, stat.st_size)
        if key in self.clips:
            self.clips.move_to_end(key)
            return self.clips[key]
        audio = decode_audio(file, sampling_rate=16000)
        if len(audio) > 30 * 16000:
            raise ValueError("đoạn dài hơn 30 giây: hãy tách câu")
        features = self.model.feature_extractor(audio)
        encoded = self.model.encode(pad_or_trim(features[:, :3000]))
        tokenizer = self.tokenizer()
        prompt = self.model.get_prompt(tokenizer, [], without_timestamps=True)
        result = self.model.model.generate(encoded, [prompt], beam_size=self.beam, max_length=224, sampling_temperature=1.0)[0]
        tokens = [t for t in result.sequences_ids[0] if t < tokenizer.eot]
        clip = {"encoded": encoded, "frames": min(3000, len(audio) // 160), "seconds": len(audio) / 16000,
                "tokens": tokens, "text": tokenizer.decode(tokens).strip(), "tokenizer": tokenizer}
        self.clips[key] = clip
        while len(self.clips) > self.KEEP:
            self.clips.popitem(last=False)
        return clip

    def words(self, clip, tokens):
        aligned = self.model.find_alignment(clip["tokenizer"], [tokens], clip["encoded"], clip["frames"])[0]
        return [{"word": w["word"].strip(), "start": float(w["start"]), "end": float(w["end"]), "prob": float(w["probability"])} for w in aligned]

    def align(self, request):
        """What the model hears (independent of the text) and, if a text is given, where its words are."""
        start = time.perf_counter()
        clip = self.encode(request["file"])
        forced = []
        text = (request.get("text") or "").strip()
        if text:
            forced = self.words(clip, clip["tokenizer"].encode(" " + text))
            # Heard word times only back up a failed forced alignment: spread them evenly.
            said = clip["text"].split()
            step = clip["seconds"] / max(1, len(said))
            heard = [{"word": w, "start": i * step, "end": (i + 1) * step} for i, w in enumerate(said)]
        else:
            heard = self.words(clip, clip["tokens"]) if clip["tokens"] else []
        return {"text": clip["text"], "heard": heard, "forced": forced, "computeSeconds": time.perf_counter() - start}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--role", choices=["tts", "asr"], required=True)
    ap.add_argument("--repo", required=True)
    ap.add_argument("--device", choices=["cpu", "cuda"], default="cpu")
    ap.add_argument("--threads", type=int, default=0)
    ap.add_argument("--batch", type=int, default=1)
    ap.add_argument("--beam", type=int, default=5)
    ap.add_argument("--compute", default="")
    args = ap.parse_args()
    args.offline = os.environ.get("NTL_OFFLINE") == "1"
    if args.offline:
        block_network()

    model = None
    load_seconds = None
    done = 0
    for line in iter(sys.stdin.readline, ""):
        if not line.strip():
            continue
        request = json.loads(line)
        reply = {"id": request.get("id")}
        try:
            op = request["op"]
            if op == "quit":
                reply.update(ok=True, data={})
                print(json.dumps(reply), file=OUT, flush=True)
                break
            if op == "stats":
                data = {"peakRssBytes": peak_rss(), "cpuSeconds": time.process_time(), "pid": os.getpid(), "requests": done, "loadSeconds": load_seconds}
            else:
                if model is None:
                    started = time.perf_counter()
                    model = (Tts if args.role == "tts" else Asr)(args)
                    load_seconds = time.perf_counter() - started
                if op == "hello":
                    data = {**model.info(request), "loadSeconds": load_seconds, "offline": args.offline, "pid": os.getpid()}
                elif op == "speak" and args.role == "tts":
                    data = model.first_audio(request) if request.get("probeStream") else model.speak(request)
                elif op == "align" and args.role == "asr":
                    data = model.align(request)
                else:
                    raise ValueError(f"lệnh không hợp lệ cho vai trò {args.role}: {op}")
                done += 1
            reply.update(ok=True, data=data)
        except Exception as error:  # reported to the caller, which decides to retry or fall back
            if not isinstance(error, Unavailable):
                import traceback
                traceback.print_exc()
            text = f"{type(error).__name__}: {error}"
            code = "OOM" if isinstance(error, MemoryError) or "out of memory" in text.lower() else "WORKER_ERROR"
            reply.update(ok=False, error={"code": code, "message": text})
        print(json.dumps(reply, ensure_ascii=False), file=OUT, flush=True)


if __name__ == "__main__":
    main()
