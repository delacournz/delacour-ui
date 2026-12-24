import { type ReactElement, useEffect, useRef, useState } from "react";
import { DeviceBezel } from "@/components/device-bezel";
import { type PreviewEntry, type PreviewId, type PreviewMedia, previews } from "@/previews/manifest";

export type PreviewProps = {
	id: PreviewId;
	/** Override the manifest's title, or pass `null` for no caption. */
	title?: string | null;
};

/**
 * A component preview: the real component, photographed on a simulator.
 *
 * The library ships raw `.tsx` compiled by Uniwind's **Metro** transform, so
 * these components cannot render on the web at all — see `.agents/rules/web/preview-media.md`.
 * The media here is the real component on a real device, which is a more honest
 * illustration than a react-native-web reproduction would be anyway.
 *
 * The picture is the whole of it. Code beside an example is hand-written in the
 * MDX, at the call site a reader would actually write — a demo file's own source
 * is a harness, and printing it taught the reader to copy the harness.
 */
export function Preview({ id, title }: PreviewProps): ReactElement {
	const entry: PreviewEntry | undefined = previews[id];

	if (!entry) {
		throw new Error(
			`Unknown preview "${id}". Run \`bun run previews\` from the repo root, ` +
				"or check apps/web/src/previews/manifest.ts for the ids that exist."
		);
	}

	const caption = title === undefined ? entry.title : title;

	return (
		<figure className="not-prose my-6 flex flex-col gap-2">
			<PreviewFrame entry={entry} />
			{caption === null ? null : <figcaption className="text-sm text-fd-muted-foreground">{caption}</figcaption>}
		</figure>
	);
}

/**
 * How big a preview is allowed to draw.
 *
 * Two caps, and both matter. The height keeps a hero from filling the viewport
 * and pushing `## Installation` below the fold. `w-auto` with no upscale keeps
 * the media at or below its intrinsic pixels: captures are 720px on their long
 * edge (`MAX_EDGE`, in the capture script), and the 900px content column was
 * stretching every one of them.
 *
 * The box is not a fixed-height stage, so a short, wide preview — a slider at
 * 720×222 — stays short instead of floating in letterbox bands.
 */
const MEDIA = "block h-auto w-auto max-w-full object-contain";

/** A component alone on the app's background. 676×720 at its tallest, so this draws it at 394×420. */
const STAGE_MEDIA = `${MEDIA} max-h-[420px]`;

/**
 * A whole phone screen, and it needs the extra height.
 *
 * A device capture is 332×720 — navbar, a list and a footer, not one control —
 * and the stage cap draws that 194px wide, at which point every row is an
 * unreadable smudge. 520px is still well under the old uncapped 607px.
 */
const DEVICE_MEDIA = `${MEDIA} max-h-[520px]`;

/**
 * The surface the media sits on.
 *
 * A `device` capture is the whole screen, so it gets a phone bezel. A `stage`
 * capture is the component alone on the app's own background, so it gets a
 * plain card — a component floating inside a phone silhouette reads as a
 * screenshot of somebody's app rather than as the component itself.
 *
 * The captured background is the house `background` — the capture run forces
 * `HOUSE_CONFIG` on the preview route. The frame is painted `bg-capture`,
 * generated from that same preset by `gen-theme`, so the
 * media meets its frame with no colour seam and the frame reads as a card on
 * the house page.
 */
function PreviewFrame({ entry }: { entry: PreviewEntry }): ReactElement {
	if (entry.frame === "device") {
		return (
			<div className="flex justify-center">
				<DeviceBezel>
					<ThemedPreview entry={entry} className={DEVICE_MEDIA} />
				</DeviceBezel>
			</div>
		);
	}

	return (
		<div className="group/preview flex justify-center overflow-hidden rounded-card border border-fd-border bg-capture">
			<ThemedPreview entry={entry} className={STAGE_MEDIA} />
		</div>
	);
}

/**
 * Both themes, swapped by CSS.
 *
 * Fumadocs redefines Tailwind's `dark` variant as `&:where(.dark, .dark *)` and
 * drives it with a class on `<html>`, so this needs no hook and no
 * mounted-guard — which is what keeps it free of the hydration flash a
 * `useTheme()` swap would have. The hidden branch is `display: none`, so the
 * browser never fetches it.
 *
 * `width`/`height` are the media's intrinsic pixels, so the box is reserved
 * before the image loads and the page does not jump.
 *
 * `fill` is for a caller that sizes the media against a fixed box — a landing
 * tile, an index card — with `h-full w-full object-contain`. A clip sits in a
 * wrapper that carries its controls, and an unsized wrapper resolves `h-full`
 * against nothing: the video drew at its intrinsic 720px and the tile cropped
 * it to a strip of the middle. `fill` makes that wrapper the box.
 */
export function ThemedPreview({
	entry,
	className,
	fill = false,
}: {
	entry: PreviewEntry;
	className: string;
	fill?: boolean;
}): ReactElement {
	return (
		<>
			<MediaFor className={className} entry={entry} fill={fill} media={entry.light} visibility="dark:hidden" />
			<MediaFor className={className} entry={entry} fill={fill} media={entry.dark} visibility="hidden dark:block" />
		</>
	);
}

/**
 * One theme's media. `visibility` is the class that shows it in its theme, and
 * it goes on the outermost element — for a clip that is the wrapper, not the
 * `<video>`, or the off-theme wrapper and its controls stay in the layout.
 */
function MediaFor({
	className,
	entry,
	fill,
	media,
	visibility,
}: {
	className: string;
	entry: PreviewEntry;
	fill: boolean;
	media: PreviewMedia;
	visibility: string;
}): ReactElement {
	if (media.video) {
		const box = fill ? "h-full w-full" : "";
		return (
			<PreviewVideo
				boxClassName={`relative ${box} ${visibility}`}
				className={className}
				entry={entry}
				poster={media.poster}
				src={media.video}
			/>
		);
	}

	return (
		<img
			alt={entry.title}
			className={`${className} ${visibility}`}
			decoding="async"
			height={entry.height}
			loading="lazy"
			src={media.poster}
			width={entry.width}
		/>
	);
}

/**
 * A looping clip of the component being used.
 *
 * Plays only while it is on screen, and starts from the observer rather than
 * from `autoplay`. That distinction is what makes `preload="none"` mean
 * anything: an `autoplay` video is fetched even with `display: none`, so the
 * off-theme copy of every clip would download on page load. Left to the
 * observer, a hidden branch never intersects, never plays and never loads.
 *
 * The same mechanism keeps the components index cheap — a card per component,
 * and only the ones actually on screen decoding.
 *
 * Honours `prefers-reduced-motion`, which for a silent looping animation is not
 * a nicety: this is exactly the kind of endless movement that setting exists to
 * stop. Those visitors get the poster and a play button.
 *
 * Everything here is in an effect. This app server-renders, so touching
 * `window` or `matchMedia` at module scope or during render would break the
 * server build outright.
 */
function PreviewVideo({
	boxClassName,
	className,
	entry,
	poster,
	src,
}: {
	boxClassName: string;
	className: string;
	entry: PreviewEntry;
	poster: string;
	src: string;
}): ReactElement {
	const video = useRef<HTMLVideoElement>(null);
	const [paused, setPaused] = useState(false);
	const [reduced, setReduced] = useState(false);

	useEffect(() => {
		const query = window.matchMedia("(prefers-reduced-motion: reduce)");
		setReduced(query.matches);
		setPaused(query.matches);

		const onChange = (event: MediaQueryListEvent): void => {
			setReduced(event.matches);
			setPaused(event.matches);
		};
		query.addEventListener("change", onChange);
		return () => query.removeEventListener("change", onChange);
	}, []);

	useEffect(() => {
		const element = video.current;
		if (!element || reduced) return;

		const observer = new IntersectionObserver(
			([visible]) => {
				if (visible?.isIntersecting) void element.play().catch(() => undefined);
				else element.pause();
			},
			{ threshold: 0.2 }
		);

		observer.observe(element);
		return () => observer.disconnect();
	}, [reduced]);

	const toggle = (): void => {
		const element = video.current;
		if (!element) return;
		if (element.paused) void element.play().catch(() => undefined);
		else element.pause();
	};

	const replay = (): void => {
		const element = video.current;
		if (!element) return;
		element.currentTime = 0;
		void element.play().catch(() => undefined);
	};

	return (
		<div className={boxClassName}>
			<video
				aria-label={entry.title}
				className={className}
				height={entry.height}
				loop
				muted
				onPause={() => setPaused(true)}
				onPlay={() => setPaused(false)}
				playsInline
				poster={poster}
				preload="none"
				ref={video}
				src={src}
				width={entry.width}
			/>
			<div className="absolute right-2 bottom-2 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover/preview:opacity-100">
				<PreviewButton label={paused ? "Play" : "Pause"} onClick={toggle}>
					{paused ? "▶" : "❙❙"}
				</PreviewButton>
				<PreviewButton label="Replay" onClick={replay}>
					↺
				</PreviewButton>
			</div>
		</div>
	);
}

function PreviewButton({
	children,
	label,
	onClick,
}: {
	children: ReactElement | string;
	label: string;
	onClick: () => void;
}): ReactElement {
	return (
		<button
			aria-label={label}
			className="rounded-md bg-fd-background/80 px-2 py-1 text-fd-muted-foreground text-xs backdrop-blur transition-colors hover:text-fd-foreground"
			onClick={onClick}
			type="button"
		>
			{children}
		</button>
	);
}
