// Fades each top-level page in. Opacity only, so fixed menus and dialogs inside keep the viewport as their frame.
export default function Template({ children }) {
  return <div className="qs-page">{children}</div>;
}
