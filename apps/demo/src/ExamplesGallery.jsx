import React from "react";

// Every governed component's example (apps/demo/examples/<Name>.jsx), rendered so the demo build compiles
// and exercises each one: a broken example fails `npm -w apps/demo run build` instead of rotting unseen.
const modules = import.meta.glob("../examples/*.jsx", { eager: true });
const examples = Object.entries(modules)
  .map(([path, module]) => ({ name: path.split("/").pop().replace(/\.jsx$/, ""), Example: module.default }))
  .sort((a, b) => a.name.localeCompare(b.name));

export default function ExamplesGallery() {
  return (
    <main style={{ padding: 24, display: "grid", gap: 16 }}>
      <h1>Governed component examples</h1>
      {examples.map(({ name, Example }) => (
        <section key={name} className="panel" id={`example-${name}`}>
          <h2>{name}</h2>
          <Example />
        </section>
      ))}
    </main>
  );
}
