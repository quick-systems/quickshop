import { Code, Note, Rich, Table } from "@/components/marketing/parts";

/** A blog article's blocks (src/content/marketing/blog.js) as readable prose. */
export default function Prose({ blocks }) {
  return (
    <div className="flex flex-col gap-5 text-[16px] font-medium leading-[1.75] text-white/70 sm:text-[17px]">
      {blocks.map((block, index) => {
        switch (block.type) {
          case "h2":
            return (
              <h2 key={index} className="mt-6 text-balance text-[1.5rem] font-semibold leading-tight tracking-[-0.025em] text-white sm:text-[1.75rem]">
                {block.text}
              </h2>
            );
          case "list":
          case "steps": {
            const List = block.type === "steps" ? "ol" : "ul";
            return (
              <List key={index} className={`flex flex-col gap-2 pl-6 marker:text-purple-300/70 ${block.type === "steps" ? "list-decimal" : "list-disc"}`}>
                {block.items.map((item) => (
                  <li key={item} className="pl-1">
                    <Rich text={item} />
                  </li>
                ))}
              </List>
            );
          }
          case "code":
            return <Code key={index} text={block.text} />;
          case "note":
            return (
              <Note key={index}>
                <Rich text={block.text} />
              </Note>
            );
          case "table":
            return <Table key={index} columns={block.columns} rows={block.rows} />;
          default:
            return (
              <p key={index}>
                <Rich text={block.text} />
              </p>
            );
        }
      })}
    </div>
  );
}
