import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import puppeteer from 'puppeteer-core';

const PORT = 5199;
const URL = `http://127.0.0.1:${PORT}/EOT-browser-game/?tiers=3&god=1&input=1&perf=1&priests=3`;

function startVite() {
  const proc = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let text = '';
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`vite did not start\n${text}`)), 20000);
    const onData = (chunk) => {
      text += chunk.toString();
      if (text.includes(String(PORT))) {
        clearTimeout(timer);
        resolve();
      }
    };
    proc.stdout.on('data', onData);
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`vite exited ${code}\n${text}`));
    });
  });
  return { proc, ready };
}

describe('Chromebook mouse plus wired keyboard', () => {
  it('plays a heavy from a real Shift keydown and a canvas click', async () => {
    const vite = startVite();
    let browser;
    try {
      await vite.ready;
      browser = await puppeteer.launch({
        executablePath: '/usr/bin/google-chrome',
        headless: true,
        args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader'],
      });
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 720 });
      await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
      await page.waitForSelector('button[data-action="play"]');
      await page.click('button[data-action="play"]');
      await page.waitForFunction(() => window.__EOT__?.mode?.() === 'play', { timeout: 20000 });

      await page.keyboard.down('ShiftLeft');
      await new Promise((resolve) => setTimeout(resolve, 600));
      const box = await page.$eval('#view', (canvas) => {
        const rect = canvas.getBoundingClientRect();
        return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
      });
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.up();

      await page.waitForFunction(() => {
        const fight = window.__EOT__?.fight?.();
        return fight && fight.moveId === 'heavy' && (fight.phase === 'startup' || fight.phase === 'active' || fight.phase === 'recovery');
      }, { timeout: 3000 });

      const fight = await page.evaluate(() => window.__EOT__.fight());
      expect(fight.moveId).toBe('heavy');
      expect(fight.charging).toBe(false);
      expect(fight.lastNote).toMatch(/heavy ok/);

      await page.keyboard.up('ShiftLeft');
      await new Promise((resolve) => setTimeout(resolve, 200));
      const after = await page.evaluate(() => window.__EOT__.fight());
      expect(after.charging).toBe(false);
      expect(after.lastNote).not.toMatch(/rejected|emberVent/);

      const log = await page.$eval('#input-log', (node) => node.textContent);
      expect(log).toMatch(/ShiftLeft down/);
      expect(log).toMatch(/shiftKey=true/);
      expect(log).toMatch(/btn=0/);
      expect(log).toMatch(/target=#view/);
      expect(log.match(/heavy ok/g)).toHaveLength(1);

      await page.evaluate(() => window.__EOT__.place({ x: 0, y: 1.05, z: 52 }));
      await new Promise((resolve) => setTimeout(resolve, 600));
      const perf = await page.evaluate(() => window.__EOT__.perfReport());
      expect(perf.drawCalls, `arena draws ${perf.drawCalls}`).toBeGreaterThan(0);
      expect(perf.drawCalls, `arena draws ${perf.drawCalls}`).toBeLessThanOrEqual(70);
      process.stdout.write(`ARENA_DRAWS ${perf.drawCalls}\n`);
    } finally {
      await browser?.close();
      vite.proc.kill('SIGTERM');
    }
  }, 60000);
});
