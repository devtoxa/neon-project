export default function PageHead({ title, desc }: { title?: string; desc?: string }) {
  return (
    <>
      {title ? <h1>{title}</h1> : null}
      {desc ? <p id="desc">{desc}</p> : null}
    </>
  );
}
