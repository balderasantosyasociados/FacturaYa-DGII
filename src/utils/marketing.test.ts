import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSocialShareLinks,
  buildTrackableShareUrl,
  computeLaunchReadiness,
  createDefaultCampaignPack,
} from './marketing';

test('buildTrackableShareUrl appends UTM parameters cleanly', () => {
  const url = buildTrackableShareUrl('https://facturaya-dgii.onrender.com/', 'whatsapp');
  assert.match(url, /^https:\/\/facturaya-dgii\.onrender\.com\/\?/);
  assert.match(url, /utm_source=whatsapp/);
  assert.match(url, /utm_campaign=facturaya_dgii/);
});

test('buildSocialShareLinks generates valid share URLs for WhatsApp, Facebook, LinkedIn, X, and Telegram', () => {
  const pack = createDefaultCampaignPack('lanzamiento', 'https://facturaya.do');
  const links = buildSocialShareLinks('https://facturaya.do', pack);

  assert.ok(links.whatsapp.startsWith('https://wa.me/?text='));
  assert.ok(links.facebook.startsWith('https://www.facebook.com/sharer/sharer.php?u='));
  assert.ok(links.linkedin.startsWith('https://www.linkedin.com/sharing/share-offsite/?url='));
  assert.ok(links.x.startsWith('https://twitter.com/intent/tweet?text='));
  assert.ok(links.telegram.startsWith('https://t.me/share/url?url='));
  assert.ok(links.email.startsWith('mailto:?subject='));
});

test('computeLaunchReadiness calculates exact launch percentage', () => {
  const partial = computeLaunchReadiness({
    seoMetaDetected: true,
    serverHealthy: true,
    campaignGenerated: false,
    shareUrlValid: true,
  });
  assert.equal(partial.percentage, 75);

  const full = computeLaunchReadiness({
    seoMetaDetected: true,
    serverHealthy: true,
    campaignGenerated: true,
    shareUrlValid: true,
  });
  assert.equal(full.percentage, 100);
});
