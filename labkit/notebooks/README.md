# Lab notebooks

These notebooks are coded versions of the labs. Each one does what its lab
does, written as Python you can read, run and change, and shows your run in
the viewer inside the notebook.

They are an extra. The labs in `~/swarm-labkit/labs` need nothing but the
terminal. The notebooks also need Jupyter.

| Notebook | Goes with |
|---|---|
| `01-overflow.ipynb` | Lab 1: Overflow |
| `02-brief.ipynb` | Lab 2: Write the brief |
| `03-summary.ipynb` | Lab 3: Return the summary |
| `04-parallel.ipynb` | Lab 4: Serial versus parallel |
| `05-shape.ipynb` | Lab 5: Rewire the shape |
| `06-baton.ipynb` | Lab 6: Pass the baton |
| `07-race.ipynb` | Lab 7: The race |
| `08-failure.ipynb` | Lab 8: Break it, then fix it |
| `09-cost.ipynb` | Lab 9: Count the cost |
| `10-gate.ipynb` | Lab 10: Set the gate |
| `11-capstone.ipynb` | Capstone: Design a swarm |

Do a lab in the terminal first if you can, then its notebook. Each notebook
makes its own runs, named `nb1-solo`, `nb5-pipeline` and so on, so it never
overwrites your lab runs.

`swarmlab.py` holds the code the notebooks share: the `Agent` class from
notebook 1, and from notebook 5 on, the two team shapes. Read it whenever a
notebook uses something it does not define.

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

   If port 8000 was taken and you used another, such as 8001, start Jupyter in
   the next step with `SWARM_PORT=8001 python3 -m notebook` instead, so that
   the notebooks find the viewer.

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
