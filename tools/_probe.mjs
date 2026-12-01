import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, locale: 'vi-VN' });
await p.goto('http://localhost:5173/#/ct3d', { waitUntil: 'load' });
await p.waitForSelector('canvas.ct-cv', { timeout: 60000 });
await p.waitForTimeout(7000);
const shot = async (name) => {
  await p.locator('.ct-vc').screenshot({ path: `tests/visual/out/_vc-${name}.png` });
};
const info = () => p.evaluate(() => {
  const cv = document.querySelector('.ct-vc-cv');
  const x = cv.getContext('2d');
  return { w: cv.width, h: cv.height, cssW: getComputedStyle(cv).width, cssH: getComputedStyle(cv).height };
});
console.log(await info());
await shot('a');
await p.getByRole('button', { name: 'Front', exact: true }).click();
await p.waitForTimeout(2000);
console.log(await info());
await shot('front');
await p.getByRole('button', { name: 'Đêm', exact: true }).click();
await p.waitForTimeout(1500);
await shot('nightsame');
await b.close();
