import { isPages } from "../storage/index.js";

export default function Hello() {
  return (
    <>
      <div id="hello" className="hit" hidden>
        <div id="hTitle">hello.</div>
        <p>
          This is a diary for the good moments: a kind message, a green build, a finished run. Drop or paste a
          screenshot on the book and it gets taped in.
        </p>
        <label className="hrow">
          <span>call it</span>
          <input id="hName" maxLength="28" placeholder="little wins" autoComplete="off" spellCheck="false" />
        </label>
        <div className="hrow">
          <span>cover</span>
          <div id="hCovers" className="hopts"></div>
        </div>
        <div className="hrow">
          <span>writing</span>
          <div id="hFonts" className="lfonts"></div>
        </div>
        <p id="hWhere">
          {isPages
            ? "Your wins stay in this browser. Clearing site data will erase them."
            : "Your wins are saved as files in the server’s data folder."}{" "}
          Back up a copy now and then under “Aa” on the page.
        </p>
        <div id="hGo">
          <button id="hMain" type="button">
            open the diary
          </button>
        </div>
      </div>
    </>
  );
}
