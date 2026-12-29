export default function WriteSlip() {
  return (
    <div id="write" className="hit" role="dialog" aria-modal="true" aria-labelledby="wTitle" hidden>
      <div id="wCard">
        <div id="wTitle">New entry</div>
        <button id="wCancel" aria-label="Discard entry">
          <i data-icon="X" />
        </button>
        <div id="wDate" />
        <img id="wPic" alt="Attached preview" hidden />
        <textarea
          id="wField"
          rows="6"
          maxLength="100000"
          placeholder="Dear diary…"
          aria-label="Diary entry"
        />
        <div id="wActions">
          <button id="wAttach" type="button">
            Add photo
          </button>
          <button id="wSave" type="button">
            Save entry
          </button>
        </div>
        <div id="wHelp">Enter to save · Shift + Enter for a new line</div>
      </div>
    </div>
  );
}
