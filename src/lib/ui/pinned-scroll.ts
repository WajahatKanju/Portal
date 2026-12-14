/** Space kept free for the top bar. */
const HEADER_CLEARANCE = 76;
/** How early the story starts, as a share of the screen. Raise it to start sooner. */
const HEAD_START = 0.5;

export type Rail = {
	railTop: number;
	railHeight: number;
	stageHeight: number;
	viewportHeight: number;
};

/** Where the stage pins, and how far (0 to 1) its story has played. */
export function pinnedScroll({ railTop, railHeight, stageHeight, viewportHeight }: Rail) {
	const top = Math.max(HEADER_CLEARANCE, (viewportHeight - stageHeight) / 2);
	const start = top + viewportHeight * HEAD_START;
	const end = top - (railHeight - stageHeight);
	const progress = Math.min(1, Math.max(0, (start - railTop) / Math.max(1, start - end)));
	return { top, progress };
}
