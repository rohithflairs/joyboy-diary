import { isPages } from "../storage/index.js";

export default function Hello() {
  return (
    <section id="hello" className="hit" aria-labelledby="hTitle" hidden>
      <img className="vista" src="landscape.svg" alt="" />
      <h1 id="hTitle">Joyboy</h1>
      <p className="intro">A day at a time, in words and pictures.</p>
      <label className="hrow">
        <span>Diary name</span>
        <input id="hName" maxLength="28" placeholder="Joyboy" autoComplete="off" spellCheck="false" />
      </label>
      <div className="hrow">
        <span>Cover</span>
        <div id="hCovers" className="hopts" role="group" aria-label="Cover color" />
      </div>
      <div className="hrow">
        <span>Writing</span>
        <div id="hFonts" className="lfonts" />
      </div>
      <div id="hGo">
        <button id="hMain" type="button">
          Open my diary <i data-icon="ArrowRight" />
        </button>
      </div>
      <p id="hWhere">
        <i data-icon="Archive" />
        {isPages
          ? "Saved in this browser. Back up before clearing site data."
          : "Saved in your server’s data folder. Back up under Aa."}
      </p>
    </section>
  );
}
