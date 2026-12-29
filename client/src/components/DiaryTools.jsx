export default function DiaryTools() {
  return (
    <>
      <nav id="dayNav" aria-label="Diary navigation">
        <button id="closeDiary" aria-label="Close diary" title="Close diary">
          <i data-icon="BookMarked" />
        </button>
        <div className="dateNav">
          <button id="previousDay" aria-label="Previous day">
            <i data-icon="ChevronLeft" />
          </button>
          <label id="dayLabel">
            <i data-icon="CalendarDays" />
            <span id="chosenDay" aria-live="polite" />
            <input id="jumpDate" aria-label="Go to date" type="date" min="0001-01-01" max="9999-12-31" />
          </label>
          <button id="nextDay" aria-label="Next day">
            <i data-icon="ChevronRight" />
          </button>
        </div>
        <button id="today">Today</button>
      </nav>
      <div id="sideNav" role="group" aria-label="Page of the day">
        <button id="leftPage">Left page</button>
        <button id="rightPage">Right page</button>
      </div>
      <dialog id="reader" aria-labelledby="readerTitle">
        <header>
          <h2 id="readerTitle" />
          <button id="exitReader" aria-label="Close full screen">
            <i data-icon="Minimize2" />
          </button>
        </header>
        <div id="readerBody" />
      </dialog>
      <div id="loading" role="status">
        Opening Joyboy…
      </div>
    </>
  );
}
