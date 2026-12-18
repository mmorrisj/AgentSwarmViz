# Lab notebooks

These notebooks are coded versions of the labs. Each one does what its lab
does, written as Python you can read, run and change, and shows your run in
the viewer inside the notebook.

They are an extra. The labs in `~/swarm-labkit/labs` need nothing but the
terminal. The notebooks also need Jupyter.

| Notebook | Goes with |
|---|---|
| `01-overflow.ipynb` | Lab 1: Overflow, and Lesson 1: Why subagents |

## Install Jupyter

Install it once, for yourself, from your class's package mirror:

```bash
python3 -m pip install --user -r ~/swarm-labkit/notebooks/requirements.txt
```

If that cannot find the package, your `pip` is not set up to use the mirror
yet. Ask your instructor for the mirror's address.

## Open a notebook

1. In one terminal, start the viewer and leave it running:

   ```bash
   swarm serve
   ```

2. In a second terminal, start Jupyter in the notebooks folder:

   ```bash
   cd ~/swarm-labkit/notebooks
   ```

   ```bash
   python3 -m notebook
   ```

3. Open the address Jupyter prints, choose a notebook, and run its cells
   from the top, one at a time, with Shift and Enter.

If your browser is on a different computer from the lab machine, forward both
ports when you connect: 8000 for the viewer and 8888 for Jupyter.

```bash
ssh -L 8000:localhost:8000 -L 8888:localhost:8888 your-name@lab-machine
```
