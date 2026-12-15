import { expect, test } from "@playwright/test";
import { build } from "esbuild";
import path from "node:path";

for (const playing of [false, true]) {
test(`saved capture pixels exclude paused, hover, end-screen and late overlays (playing=${playing})`, async ({ page }) => {
	const bundled = await build({
		stdin: {
			contents: `export { captureElementImage } from "commons/os"; export { YOUTUBE_CAPTURE_CSS } from "./src/video/youtubeCapture";`,
			resolveDir: path.resolve("."),
		},
		bundle: true, write: false, format: "iife", globalName: "Capture", minify: true,
		external: ["obsidian"],
	});
	await page.route("**/capture-player", (route) => route.fulfill({
		contentType: "text/html",
		body: `<style>
			body { margin: 0; background: black; }
			video { width: 320px; height: 180px; }
			.overlay { position: absolute; background: red; color: white; inset: 0; }
			.ytp-caption-window-container { position: absolute; left: 100px; top: 150px; width: 120px; height: 20px; background: yellow; }
		</style>
		<div id="movie_player"><div class="html5-video-container"><video muted></video></div>
		<div class="ytp-large-play-button overlay">PLAY</div><div class="ytp-chrome-top overlay">Title</div>
		<div class="ytp-pause-overlay overlay">More videos</div><div class="ytp-endscreen-content overlay">Replay</div>
		<div class="ytp-caption-window-container"><span>Captions</span></div></div>`,
	}));
	await page.setContent(`<style>body { margin: 0; } #stage { width: 320px; height: 180px; overflow: hidden; } iframe { border: 0; width: 320px; height: 180px; }</style>
		<div id="stage"><iframe name="capture-player" src="http://127.0.0.1:4173/capture-player"></iframe></div>`);
	const iframe = page.locator("iframe");
	const frame = await (await iframe.elementHandle())!.contentFrame();
	if (!frame) throw new Error("Missing synthetic player frame.");
	await frame.waitForSelector("video");
	await frame.evaluate(async (playing) => {
		const canvas = document.createElement("canvas");
		canvas.width = 320; canvas.height = 180;
		const context = canvas.getContext("2d")!;
		context.fillStyle = "rgb(20, 160, 80)"; context.fillRect(0, 0, 320, 180);
		context.fillStyle = "rgb(0, 0, 255)"; context.fillRect(70, 70, 20, 20);
		const video = document.querySelector("video")!;
		video.srcObject = canvas.captureStream();
		await video.play();
		if (!playing) video.pause();
	}, playing);
	await page.exposeFunction("executeFrameScript", (code: string) => frame.evaluate(code));
	let pixelCaptures = 0;
	await page.exposeFunction("capturePixels", async (rect: { x: number; y: number; width: number; height: number }) => {
		pixelCaptures++;
		// New UI appearing after preparation must remain excluded from the saved pixels.
		await frame.evaluate(() => {
			const overlay = document.createElement("div");
			overlay.className = "new-youtube-overlay overlay"; overlay.textContent = "Late menu";
			document.querySelector("#movie_player")!.appendChild(overlay);
		});
		return Array.from(await page.screenshot({ clip: rect }));
	});
	await page.addScriptTag({ content: `globalThis.require = () => ({});` });
	await page.addScriptTag({ content: bundled.outputFiles[0].text });
	const result = await page.evaluate(async () => {
		type Rect = { x: number; y: number; width: number; height: number };
		const api = globalThis as unknown as {
			Capture: { captureElementImage(el: Element, region?: Rect, styles?: { iframe: HTMLIFrameElement; css: string; videoSelector: string }): Promise<Uint8Array | null>; YOUTUBE_CAPTURE_CSS: string };
			executeFrameScript(code: string): Promise<unknown>;
			capturePixels(rect: Rect): Promise<number[]>;
			__electronRemote: unknown;
		};
		const iframe = document.querySelector("iframe")!;
		api.__electronRemote = { getCurrentWindow: () => ({
			isDestroyed: () => false,
			webContents: {
				mainFrame: { framesInSubtree: [{ name: iframe.name, url: iframe.src, executeJavaScript: api.executeFrameScript }] },
				capturePage: async (rect: Rect) => {
					const bytes = await api.capturePixels(rect);
					return { isEmpty: () => false, toPNG: () => Uint8Array.from(bytes) };
				},
			},
		}) };
		const capture = async (region?: Rect, prepare = true) => {
			const bytes = await api.Capture.captureElementImage(document.querySelector("#stage")!, region, prepare ? {
				iframe, css: api.Capture.YOUTUBE_CAPTURE_CSS, videoSelector: ".html5-video-container video",
			} : undefined);
			if (!bytes) throw new Error("Capture preparation or pixel capture failed.");
			const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
			const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
			const ctx = canvas.getContext("2d")!; ctx.drawImage(image, 0, 0); image.close();
			const pixel = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3);
			return { width: canvas.width, height: canvas.height, center: pixel(50, 50), top: pixel(10, 10),
				bottom: pixel(10, canvas.height - 5), caption: pixel(210, Math.min(160, canvas.height - 1)) };
		};
		return { baseline: await capture(undefined, false), whole: await capture(), crop: await capture({ x: 25, y: 30, width: 220, height: 100 }) };
	});
	expect(result.baseline.center).toEqual([255, 0, 0]);
	expect(result.whole).toEqual({ width: 320, height: 180, center: [20, 160, 80], top: [20, 160, 80], bottom: [20, 160, 80], caption: [255, 255, 0] });
	expect(result.crop.width).toBe(220);
	expect(result.crop.height).toBe(100);
	expect(result.crop.center).toEqual([0, 0, 255]);
	await expect(frame.locator(".ytp-large-play-button")).toBeVisible();
	await expect(frame.locator('style[id^="commons-capture-"]')).toHaveCount(0);
	await frame.evaluate(() => {
		const video = document.querySelector("video")!;
		const stream = video.srcObject as MediaStream;
		for (const track of stream.getTracks()) track.stop();
		video.srcObject = null; video.load();
	});
	expect(await page.evaluate(async () => {
		const api = (globalThis as unknown as { Capture: {
			captureElementImage(el: Element, region: undefined, styles: { iframe: HTMLIFrameElement; css: string; videoSelector: string }): Promise<Uint8Array | null>;
			YOUTUBE_CAPTURE_CSS: string;
		} }).Capture;
		return api.captureElementImage(document.querySelector("#stage")!, undefined, {
			iframe: document.querySelector("iframe")!, css: api.YOUTUBE_CAPTURE_CSS, videoSelector: ".html5-video-container video",
		});
	})).toBeNull();
	expect(pixelCaptures).toBe(3);
	await expect(frame.locator('style[id^="commons-capture-"]')).toHaveCount(0);
});
}

test("timestamp clicks cannot paint overlays, even on the first frame after seeking", async ({ page }) => {
	const bundled = await build({
		stdin: {
			resolveDir: path.resolve("."),
			contents: `
				import { YouTubeEmbed } from "./src/video/youtubePlayer";
				import { timestampForEvent } from "./src/video/timestampLinks";
				import { setFrameStyles } from "commons/os";
				import { YOUTUBE_PLAYER_CSS } from "./src/video/youtubeCapture";
				export function start() {
					const parent = document.querySelector("#stage");
					parent.createEl = (tag, options) => {
						const el = document.createElement(tag); el.className = options.cls;
						for (const [key, value] of Object.entries(options.attr)) el.setAttribute(key, value);
						el.addClass = (cls) => el.classList.add(cls); el.removeClass = (cls) => el.classList.remove(cls);
						parent.appendChild(el); return el;
					};
					globalThis.__electronRemote = { getCurrentWindow: () => ({ webContents: {
						mainFrame: { get framesInSubtree() {
							const iframe = parent.querySelector("iframe");
							return [{ name: iframe.name, url: iframe.src, executeJavaScript: globalThis.executeFrameScript }];
						} }
					} }) };
					const player = new YouTubeEmbed(parent, "abcdefghijk", 0, () => {}, {
						framePreparation: {
							run: (iframe) => setFrameStyles(iframe, "watchword-player-overlays", YOUTUBE_PLAYER_CSS),
							onError: (error) => { document.querySelector("#error").textContent = String(error); }
						}
					});
					document.querySelector("a").addEventListener("click", (evt) => {
						const request = timestampForEvent(evt, "viewer");
						if (request) { evt.preventDefault(); player.seekTo(request.seconds); player.play(); }
					});
					globalThis.fixturePlayer = player;
				}
			`,
		},
		bundle: true, write: false, format: "iife", globalName: "PlayerFixture", minify: true,
		external: ["obsidian"],
	});
	await page.route("https://www.youtube.com/embed/**", (route) => route.fulfill({
		contentType: "text/html",
		body: `<style>
			body { margin: 0; background: black; }
			video { display: block; width: 320px; height: 180px; background: rgb(20, 160, 80); }
			.overlay { position: absolute; inset: 0; background: red; color: red; }
		</style>
		<div class="html5-video-container"><video></video></div><div class="overlay">Initial play button</div>
		<script>
			globalThis.samples = [];
			addEventListener("message", (evt) => {
				const message = JSON.parse(evt.data);
				if (message.func !== "seekTo") return;
				const overlay = document.createElement("div"); overlay.className = "overlay";
				document.body.appendChild(overlay);
				const samples = globalThis.samples = [getComputedStyle(overlay).visibility];
				const sample = () => {
					samples.push(getComputedStyle(overlay).visibility);
					if (samples.length < 9) requestAnimationFrame(sample);
				};
				requestAnimationFrame(sample);
			});
		</script>`,
	}));
	await page.setContent(`<style>body { margin: 0; } #stage { width: 320px; height: 180px; background: black; }</style>
		<div id="stage"></div><a href="https://www.youtube.com/watch?v=abcdefghijk&t=65">1:05</a><div id="error"></div>`);
	await page.addStyleTag({ path: path.resolve("styles.css") });
	let release!: () => void;
	const preparationGate = new Promise<void>((resolve) => { release = resolve; });
	await page.exposeFunction("executeFrameScript", async (code: string) => {
		await preparationGate;
		const frame = await (await page.locator("iframe").elementHandle())!.contentFrame();
		if (!frame) throw new Error("Missing synthetic YouTube frame.");
		return frame.evaluate(code);
	});
	await page.addScriptTag({ content: `globalThis.require = () => ({});` });
	await page.addScriptTag({ content: bundled.outputFiles[0].text });
	await page.evaluate("PlayerFixture.start()");
	const iframe = page.locator("iframe");
	await expect(iframe).toHaveCSS("visibility", "hidden");
	release();
	await expect(iframe).not.toHaveClass(/is-preparing/);
	const frame = await (await iframe.elementHandle())!.contentFrame();
	if (!frame) throw new Error("Missing synthetic YouTube frame.");
	for (const seconds of [65, 90, 10]) {
		await page.locator("a").evaluate((el, seconds) => el.setAttribute("href", `https://www.youtube.com/watch?v=abcdefghijk&t=${seconds}`), seconds);
		await frame.evaluate("globalThis.samples = []");
		await page.locator("a").click();
		await frame.waitForFunction("globalThis.samples.length === 9");
		expect(await frame.evaluate("globalThis.samples")).toEqual(Array(9).fill("hidden"));
		const png = await page.locator("#stage").screenshot();
		expect(await page.evaluate(async (bytes) => {
			const image = await createImageBitmap(new Blob([Uint8Array.from(bytes)], { type: "image/png" }));
			const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
			const ctx = canvas.getContext("2d")!; ctx.drawImage(image, 0, 0); image.close();
			return Array.from(ctx.getImageData(160, 90, 1, 1).data).slice(0, 3);
		}, Array.from(png))).toEqual([20, 160, 80]);
	}
	await expect(page.locator("#error")).toBeEmpty();
	await expect(frame.locator("#watchword-player-overlays")).toHaveCount(1);
	await page.evaluate("fixturePlayer.destroy()");
});
