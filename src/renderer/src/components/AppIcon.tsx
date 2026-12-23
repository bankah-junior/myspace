/** A stable colour for an app without an icon, from its name. */
function hue(name: string): number {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

/** An app's own icon, or its first letter on a colour of its own. */
export function AppIcon({ name, icon }: { name: string; icon: string | undefined }): React.JSX.Element {
  return icon ? (
    <img className="app-row-icon" src={icon} alt="" />
  ) : (
    <span className="app-row-icon letter" style={{ background: `hsl(${hue(name)} 55% 50%)` }} aria-hidden="true">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
