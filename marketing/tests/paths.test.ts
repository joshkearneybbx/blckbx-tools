import { describe, expect, it } from 'vitest';
import { isBlogPath, normalizePath, titleFromSlug } from '@/lib/paths';

describe('normalizePath', () => {
  it('strips domain, query, hash, case and trailing slashes', () => {
    expect(normalizePath('https://blckbx.co.uk/Blog/My-Post/?utm=x#top')).toBe('/blog/my-post');
    expect(normalizePath('/blog/other-post/')).toBe('/blog/other-post');
    expect(normalizePath('')).toBe('/');
    expect(normalizePath('/')).toBe('/');
  });
});

describe('isBlogPath', () => {
  const blogHosts = ['blog.blckbx.co.uk'];
  it('matches the blog prefix on the main site', () => {
    expect(isBlogPath('https://blckbx.co.uk/blog/some-post/', '/blog/', blogHosts)).toBe(true);
    expect(isBlogPath('/services/', '/blog/', blogHosts)).toBe(false);
  });
  it('matches anything on the blog host', () => {
    expect(isBlogPath('https://blog.blckbx.co.uk/the-cost-of-burnout-for-employers', '/blog/', blogHosts)).toBe(true);
  });
});

describe('titleFromSlug', () => {
  it('prettifies slugs, keeping small words lower mid-title', () => {
    expect(titleFromSlug('/blog/27-life-admin-tasks-that-eat-up-your-day')).toBe(
      '27 Life Admin Tasks that Eat Up your Day'
    );
    expect(titleFromSlug('/blog/10-tasks-you-should-delegate-to-a-personal-assistant')).toBe(
      '10 Tasks you Should Delegate to a Personal Assistant'
    );
  });
});
