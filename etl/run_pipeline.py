
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path


# LIBRARY ELT - PIPELINE ORCHESTRATOR

PROJECT_ROOT = Path(__file__).resolve().parents[1]
PYTHON = sys.executable

PIPELINE_STAGES = [
    ("EXTRACTION", PROJECT_ROOT / "etl" / "extract.py"),
    ("RAW DATA LOADING", PROJECT_ROOT / "etl" / "load.py"),
    ("DATA TRANSFORMATION", PROJECT_ROOT / "etl" / "transform.py"),
    ("DATA QUALITY VALIDATION", PROJECT_ROOT / "etl" / "validate.py"),
]


def run_stage(stage_name, script_path):

    print("\n" + "=" * 65)
    print(f"STARTING: {stage_name}")
    print("=" * 65)

    start_time = time.time()

    result = subprocess.run(
        [PYTHON, str(script_path)],
        cwd=PROJECT_ROOT,
        check=False
    )

    duration = round(time.time() - start_time, 2)

    if result.returncode != 0:
        print("\n" + "!" * 65)
        print(f"PIPELINE FAILED: {stage_name}")
        print(f"Exit code: {result.returncode}")
        print("!" * 65)

        return False, duration

    print(f"\n{stage_name} COMPLETED SUCCESSFULLY")
    print(f"Execution time: {duration} seconds")

    return True, duration


def main():

    pipeline_start = time.time()
    execution_time = datetime.now()

    print("=" * 65)
    print("LIBRARY ELT - AUTOMATED PIPELINE")
    print("=" * 65)

    print(f"Project: {PROJECT_ROOT}")
    print(f"Python: {PYTHON}")
    print(f"Started: {execution_time}")

    results = []

    for stage_name, script_path in PIPELINE_STAGES:

        if not script_path.exists():
            print(f"\nERROR: Script not found: {script_path}")
            return 1

        success, duration = run_stage(
            stage_name,
            script_path
        )

        results.append(
            (stage_name, success, duration)
        )

        if not success:
            break

    total_duration = round(
        time.time() - pipeline_start, 2
    )

    print("\n" + "=" * 65)
    print("LIBRARY ELT - PIPELINE EXECUTION REPORT")
    print("=" * 65)

    for stage, success, duration in results:

        status = "SUCCESS" if success else "FAILED"

        print(
            f"{stage:<30} {status:<10} {duration}s"
        )

    print("-" * 65)
    print(f"Total execution time: {total_duration} seconds")

    if len(results) == len(PIPELINE_STAGES) and all(
        result[1] for result in results
    ):

        print("\nCOMPLETE ELT PIPELINE SUCCESSFUL")
        return 0

    print("\nELT PIPELINE FAILED")
    return 1


if __name__ == "__main__":
    sys.exit(main())
