"""Copy to a new file, publishing byte counts to a running Topglint instance."""
import argparse
import json
import subprocess
import time
import uuid
from pathlib import Path


def copy(source: Path, destination: Path, exe: str):
    transfer_id = uuid.uuid4().hex
    copied = 0
    total = None
    warned = False

    def report(state):
        nonlocal warned
        payload = dict(id=transfer_id, label=source.name, state=state,
                       bytes=copied, totalBytes=total)
        try:
            subprocess.run([exe, "--progress"], input=json.dumps(payload).encode(),
                           check=True, timeout=3)
        except (OSError, subprocess.SubprocessError):
            if not warned:
                print("Topglint is unavailable. Continuing the copy.")
                warned = True

    try:
        total = source.stat().st_size
        report("running")
        last = time.monotonic()
        with source.open("rb") as src, destination.open("xb") as dst:
            while block := src.read(1024 * 1024):
                copied += dst.write(block)
                if copied > total:
                    total = None
                    raise OSError("Source grew during the copy")
                if time.monotonic() - last >= 0.5:
                    report("running")
                    last = time.monotonic()
            if copied != total:
                raise OSError("Source shrank during the copy")
        report("succeeded")
    except KeyboardInterrupt:
        report("canceled")
        raise
    except OSError:
        report("failed")
        raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--exe", default="topglint.exe")
    args = parser.parse_args()
    copy(args.source, args.destination, args.exe)
