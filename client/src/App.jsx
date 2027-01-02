import DiaryTools from "./components/DiaryTools";
import { memo, useEffect } from "react";
import Desk from "./components/Desk";
import Zoom from "./components/Zoom";
import WriteSlip from "./components/WriteSlip";
import Hello from "./components/Hello";
import { prefs, report, embedded } from "./storage/index";

let boot;

// The engine owns these nodes after mount, including their positions during turns.
export default memo(function App() {
  useEffect(() => {
    boot ??= prefs
      .load()
      .then(() => import("./engine/app.js"))
      .catch((error) => {
        report("Could not open your diary. " + error.message + " Fix the problem and reload.");
        if (embedded) parent.postMessage("joyboy:error", location.origin);
      });
  }, []);

  return (
    <>
      <Desk />
      <DiaryTools />
      <Zoom />
      <WriteSlip />
      <Hello />
      <input id="pick" type="file" accept=".json,application/json" hidden />
      <input id="pics" type="file" accept="image/*" multiple hidden />
      <input id="attach" type="file" accept="image/*" hidden />
      <div id="notice" role="alert" hidden>
        <span id="message" />
        <button aria-label="Dismiss" onClick={() => (document.getElementById("notice").hidden = true)}>
          ×
        </button>
      </div>
    </>
  );
});
