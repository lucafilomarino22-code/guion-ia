// The public AdSense tag and ads.txt must identify the same publisher.
// Emit the tag in static HTML so site verification works before the app starts.
export default function adsense() {
  let client
  return {
    name: 'guion-adsense',
    apply: 'build',
    configResolved(config) {
      client = config.env.VITE_ADSENSE_CLIENT ?? 'ca-pub-3613570936186934'
      if (client && !/^ca-pub-\d{16}$/.test(client))
        throw Error('ID de editor de AdSense incorrecto')
    },
    transformIndexHtml() {
      if (!client) return
      return [
        {
          tag: 'meta',
          attrs: { name: 'google-adsense-account', content: client },
          injectTo: 'head',
        },
        {
          tag: 'script',
          attrs: {
            async: true,
            src: 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + client,
            crossorigin: 'anonymous',
          },
          injectTo: 'head',
        },
      ]
    },
    generateBundle() {
      if (client)
        this.emitFile({
          type: 'asset',
          fileName: 'ads.txt',
          source: 'google.com, ' + client.slice(3) + ', DIRECT, f08c47fec0942fa0\n',
        })
    },
  }
}
