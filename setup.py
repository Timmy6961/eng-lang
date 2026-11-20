"""Setup script for the ENG programming language."""

from setuptools import find_packages, setup

setup(
    name="eng-lang",
    version="1.0.0",
    description="ENG — A plain-English programming language for everyone.",
    python_requires=">=3.11",
    packages=find_packages(include=["eng", "eng.*"]),
    entry_points={
        "console_scripts": [
            "eng=eng.cli:main",
        ],
    },
)
