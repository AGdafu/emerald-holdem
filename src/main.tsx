import { createRoot } from "react-dom/client";
import Entrance from "./Entrance";
import Online from "./Online";
createRoot(document.getElementById("root")!).render(location.pathname.replace(/\/$/,"")==="/online" ? <Online/> : <Entrance/>);
