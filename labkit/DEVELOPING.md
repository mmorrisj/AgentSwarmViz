# Developing the lab kit

Run these from the `labkit` folder of the repository.

```bash
python3 -m unittest discover -s . -t . -p 'test_*.py'
```

```bash
shellcheck -x bin/swarm install.sh build.sh sample/sample-run.sh tests/rocky9.sh agents/*.sh labs/check-lib.sh labs/*/*.sh labs/capstone/tools/*.sh
```

```bash
./build.sh
```

`build.sh` builds the viewer and writes `dist/swarm-labkit.tar.gz`.
`tests/rocky9.sh` installs that tarball in a Rocky Linux 9 container with no
network and no root, and runs the sample. It needs Docker.

`tools/make_lab_data.py` writes the data files the labs ship with.
