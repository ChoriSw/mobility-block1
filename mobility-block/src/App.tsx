import { usePath } from "./lib/router";
import { Home } from "./pages/Home";
import { Editor } from "./pages/Editor";
import { ClientView } from "./pages/ClientView";

export function App() {
  const path = usePath();
  const edit = path.match(/^\/plan\/([a-z0-9]+)\/?$/);
  if (edit) return <Editor key={edit[1]} id={edit[1]} />;
  const view = path.match(/^\/p\/([a-z0-9]+)\/?$/);
  if (view) return <ClientView key={view[1]} id={view[1]} />;
  return <Home />;
}
