# A User's Guide to Fukaya–KLRW Theory

This is a reader's entry point to the Fukaya–KLRW construction. The goal is to explain the machine before giving all of its technical foundations.

## The five-minute picture

Fukaya–KLRW theory constructs categories from **decorated surfaces**. The geometric objects are collections of colored arcs, and after positive wrapping their intersections give Floer generators. Those generators can be organized as the familiar strand diagrams of KLR/KLRW theory.

The basic dictionary is

$$
\text{decorated surface}
\longrightarrow
\text{colored arcs}
\longrightarrow
\text{Floer generators}
\longrightarrow
\text{strand diagrams}.
$$

Composition is computed by counting holomorphic disks. The local disk counts produce the relations between the diagrams:

$$
\text{holomorphic disks}
\longrightarrow
\text{KLR/KLRW relations}.
$$

So the slogan is:

> A diagrammatic algebraic relation is the shadow of a geometric statement about holomorphic disks.

### What goes into the machine?

At a first pass, the input is

$$
(G,\;X,\;\lambda,\;\alpha).
$$

Here $G$ supplies the Cartan/color data; $X$ is an oriented surface with boundary; $\lambda$ records marked points with dominant coweight labels; and $\alpha$ tells us how many moving particles of each color are present.

Think of $\alpha$ as a collection of colored particles moving on $X$, while the marked points provide the red KLRW data.

### Objects and morphisms

A basic object is a collection of pairwise disjoint colored arcs in the surface. Each base arc also carries a standard auxiliary fiber condition in $\mathbb C^*$; that extra coordinate is essential to the Floer problem, but much of the combinatorics can be pictured using the colored base arcs.

To compute morphisms, positively wrap one object relative to another. The resulting intersection points are Floer generators. In the examples of interest, these generators admit a strand-diagram description.

### Where do the relations come from?

The answer is geometric: **holomorphic disks**.

Bigons give quadratic relations. Three-strand configurations produce braid-type relations. When a disk intersects a distinguished collision or marked-point divisor, its contribution is recorded by the coefficient variables

$$
\hbar_i,\qquad t_{ij},\qquad \eta_b.
$$

Thus the coefficients remember geometric intersection data rather than being formal decorations added afterward.

### How do I use the theory?

1. Draw the decorated surface, its stops, and marked points.
2. Choose a convenient collection of colored arcs.
3. Positively wrap one collection relative to another.
4. Read the intersections as strand diagrams.
5. Identify the relevant local holomorphic disks.
6. Translate those disk counts into algebraic relations.
7. Recognize the resulting endomorphism algebra or category.
8. Use the algebraic model to compute morphisms, modules, or functors induced by changing the surface.

## A note on foundations

In this guide, $F_G(X_\lambda)$ denotes the practical cylindrical Fukaya category used in the KLR/KLRW calculations. Its operations are described by holomorphic curves satisfying explicit cylindrical conditions.

The current setup treats the required analytic package—regularity, compactness, gluing, orientations, and coherent continuation data—as a foundational input rather than silently claiming it has all been proved in the present exposition.

There is a deeper geometric picture in which this construction should arise from a Fukaya–Seidel category of an open Zastava space with a Whittaker superpotential. That interpretation will come later; it is not needed to begin using the cylindrical model.

## What comes next

The longer version of this note will develop the following layers:

- the surface data and the cylindrical model;
- objects, wrapping, and continuation;
- KLR and KLRW generators;
- local disk calculations and relations;
- worked low-rank examples;
- gradings and coefficient systems;
- gluing and functoriality;
- the Zastava geometry behind the model;
- a precise ledger of proved statements, computational inputs, and conjectural foundations.
