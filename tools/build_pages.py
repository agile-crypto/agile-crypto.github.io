# Builds the Citius sub-pages (get-started, releases, research, contribute) from one shell.
# Usage: python3 -I build_pages.py <site dir>
import sys, os, html, re

SITE = sys.argv[1]
GH = 'https://github.com/agile-crypto'

# the inline script that takes three kit :has() rules out of the page (it explains itself in index.html); taken
# from the home page so that it lives in one place
with open(os.path.join(SITE, 'index.html')) as _f:
    _m = re.search(r'<script>\n/\* Three kit rules.*?</script>\n', _f.read(), re.S)
if not _m:
    sys.exit('build_pages: the kit-rule patch is missing from index.html')
KIT_PATCH = _m.group(0)

# the project's status, said the same way on every page (the home page's hero and footer say it too)
BETA = 'early 2027'
# the deployment modes section of get-started.html (and its links and figure); hidden for now
SHOW_DEPLOY = False
DEPLOY_LINK = '<li><a href="get-started.html#deploy">Deployment modes</a></li>' if SHOW_DEPLOY else ''
STATUS_HTML = f'<p class="status-line"><span class="status-tag">Work in progress</span> A beta release is planned for {BETA}. Until then, the API and the components can change.</p>'

HEAD = '''<!doctype html>
<html lang="en" data-type="software" data-radius="sharp" data-ground="sage" data-buttons="pill" data-motion>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="share.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#ffffff">
<script>(function(d){{var t;try{{t=localStorage.getItem('citius-theme')}}catch(e){{}}if(t!=='light'&&t!=='dark')t=window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.theme=t;d.classList.add('js');if(t==='dark')document.querySelector('meta[name=theme-color]').setAttribute('content','#161616')}})(document.documentElement)</script>
<meta name="site-kind" content="software">
<meta name="page-type" content="software">
<link rel="preload" href="assets/fonts/ibm-plex-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/system.css">
<link rel="stylesheet" href="assets/ui/cards.css">
<link rel="stylesheet" href="assets/motion/motion.css">
<link rel="stylesheet" href="assets/icons/icon.css">
<link rel="stylesheet" href="assets/site.css?v=21">
<link rel="stylesheet" href="assets/ibm.css?v=27">
<script>document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)</script>
{patch}</head>
<body class="doc-page">
'''

NAV_ITEMS = [('index.html#how', 'Concepts', None), ('releases.html', 'Releases', 'releases'),
             ('research.html', 'Research', 'research'), ('contribute.html', 'Contribute', 'contribute')]

# the light and dark switch in the bar (assets/theme.js); the same markup as on the home page
THEME_TOGGLE = '''      <button class="theme-toggle" type="button" data-theme-toggle aria-pressed="false" aria-label="Dark theme" title="Switch to the dark theme">
        <svg class="i-moon" viewBox="0 0 20 20" aria-hidden="true"><path d="M16 12.4A6.6 6.6 0 0 1 7.6 4a6.6 6.6 0 1 0 8.4 8.4Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
        <svg class="i-sun" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M10 1.8v2.1M10 16.1v2.1M1.8 10h2.1M16.1 10h2.1M4.2 4.2l1.5 1.5M14.3 14.3l1.5 1.5M4.2 15.8l1.5-1.5M14.3 5.7l1.5-1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
        <span class="theme-toggle__label">Dark theme</span>
      </button>
'''

def nav(cur):
    items = []
    for href, word, key in NAV_ITEMS:
        ac = ' aria-current="page"' if key and key == cur else ''
        items.append(f'      <div class="nav__item"><a class="nav__link" href="{href}"{ac}>{word}</a></div>')
    return f'''<header class="nav nav--centre">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#top">Skip to content</a>
    <a class="nav__logo" href="index.html">Citius</a>
    <nav class="nav__links" aria-label="Main">
{chr(10).join(items)}
    </nav>
    <div class="nav__actions">
{THEME_TOGGLE}      <a class="nav__link" href="{GH}">GitHub</a>
      <a class="btn btn--primary" href="get-started.html">Try the quickstart</a>
    </div>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
  </div>
</header>
'''

FOOT = f'''<footer class="doc-foot ground-inverse" id="contact">
  <div class="wrap">
    <div class="grid">
      <div class="span-4 stack-4">
        <a class="nav__logo" href="index.html">Citius</a>
        <p class="footer__lede">An intent-based cryptography API from IBM Research Europe, Zurich.</p>
        <p class="footer__status">Work in progress. Beta release planned for {BETA}.</p>
      </div>
      <div class="span-2 footer__col"><h3>Use</h3><ul><li><a href="get-started.html">Quickstart</a></li>{DEPLOY_LINK}<li><a href="get-started.html#install">Install</a></li><li><a href="get-started.html#docs">Documentation</a></li></ul></div>
      <div class="span-2 footer__col"><h3>Reference</h3><ul><li><a href="templates.html">Templates</a></li><li><a href="releases.html">Releases</a></li><li><a href="{GH}/api">API specification</a></li></ul></div>
      <div class="span-2 footer__col"><h3>Project</h3><ul><li><a href="research.html">Research</a></li><li><a href="contribute.html">Contributing</a></li></ul></div>
      <div class="span-2 footer__col"><h3>Help</h3><ul><li><a href="contribute.html#security">Security</a></li><li><a href="contribute.html#community">Community</a></li><li><a href="{GH}">GitHub</a></li></ul></div>
    </div>
    <div class="footer__legal">
      <span>&copy; 2026 IBM Research Europe and contributors &nbsp; <a href="https://www.apache.org/licenses/LICENSE-2.0">Apache License 2.0</a></span>
      <span class="credits">Product names and logos are trademarks of their owners</span>
    </div>
  </div>
</footer>
'''

SCRIPTS = '''<script src="assets/theme.js?v=2" defer></script>
<script type="module" src="assets/system.js"></script>
<script type="module" src="assets/motion/motion.js"></script>
{extra}<script src="assets/site.js" defer></script>
</body>
</html>
'''

def code(text, lang=''):
    """A copyable code block; lines starting with '# ' become muted comments."""
    out = []
    for ln in text.strip('\n').split('\n'):
        e = html.escape(ln)
        if ln.lstrip().startswith('# ') or ln.lstrip().startswith('// '):
            e = f'<span class="c">{e}</span>'
        out.append(e)
    body = '\n'.join(out)
    return f'<div class="copy-wrap"><pre class="block"><code>{body}</code></pre><button class="copy-btn" type="button" data-copy>Copy</button></div>'

def sec(id_, title, body, toc=None):
    return f'''  <section class="doc-sec" id="{id_}" aria-labelledby="{id_}-h">
    <div class="wrap doc-grid">
      <div><h2 id="{id_}-h">{title}</h2></div>
      <div class="doc-body">
{body}
      </div>
    </div>
  </section>
'''

# the scripts a page with an animated figure needs: the motion tier (assets/tier.js) and the player
CLIP_SCRIPTS = '<script src="assets/tier.js?v=1" defer></script>\n<script src="assets/media.js?v=1" defer></script>\n'

def clip(name, alt, caption):
    """An animated figure (tools/build_media.py): the poster of each theme, which the player replaces with the
    video. The poster is the finished picture, so without the video nothing is missing."""
    return f'''<figure class="clip" data-clip="{name}">
          <div class="clip__frame">
            <img class="clip__poster clip__poster--light" src="assets/media/{name}-light.webp" alt="{html.escape(alt)}" width="1600" height="600" loading="lazy" decoding="async">
            <img class="clip__poster clip__poster--dark" src="assets/media/{name}-dark.webp" alt="{html.escape(alt)}" width="1600" height="600" loading="lazy" decoding="async">
          </div>
          <figcaption class="clip__cap"><span>{caption}</span><button class="clip__btn" type="button" hidden>Play</button></figcaption>
        </figure>'''

def sec_fig(id_, title, intro, figure, body=''):
    """A section whose figure takes the full width of the page under the heading and the introduction: the
    figures are wide (8:3) and their text must stay legible."""
    rest = f'''
    <div class="wrap doc-grid">
      <div></div>
      <div class="doc-body">
{body}
      </div>
    </div>''' if body else ''
    return f'''  <section class="doc-sec" id="{id_}" aria-labelledby="{id_}-h">
    <div class="wrap doc-grid">
      <div><h2 id="{id_}-h">{title}</h2></div>
      <div class="doc-body">
{intro}
      </div>
    </div>
    <div class="wrap">
        {figure}
    </div>{rest}
  </section>
'''

def page(fname, cur, title, desc, h1, lead, sections, extra=''):
    hero = f'''  <section class="doc-hero" aria-labelledby="page-h">
    <div class="wrap">
      <a class="crumb" href="index.html">Citius home</a>
      <h1 id="page-h">{h1}</h1>
      <p class="t-lead">{lead}</p>
      {STATUS_HTML}
    </div>
  </section>
'''
    doc = HEAD.format(title=html.escape(title), desc=html.escape(desc), patch=KIT_PATCH) + nav(cur) + '<main id="top"><div class="doc-main">\n' + hero + ''.join(sections) + '</div></main>\n' + FOOT + SCRIPTS.format(extra=extra)
    with open(os.path.join(SITE, fname), 'w') as f:
        f.write(doc)

# ---------------------------------------------------------------- get-started.html
POLICY = '''{
  "version": "1",
  "allowed_templates": [
    "ecdsa-p256-sha256-der",
    "ml-dsa-65"
  ],
  "allowed_operations": {
    "key_operations": [
      "create_key", "read_key", "sign", "verify"
    ]
  }
}'''

GO_MAIN = '''package main

import (
	"context"
	"log"

	"github.com/agile-crypto/citius-go-sdk/client/common"
	"github.com/agile-crypto/citius-go-sdk/client/common/scope"
	"github.com/agile-crypto/citius-go-sdk/client/crypto"
	"github.com/agile-crypto/citius-go-sdk/client/cryptopolicy"
	"github.com/agile-crypto/citius-go-sdk/client/keymanagement"
)

func main() {
	ctx := context.Background()
	pol, err := cryptopolicy.NewClientFromConfigFile(ctx, "citius.yaml")
	if err != nil { log.Fatal(err) }
	km, err := keymanagement.NewClientFromConfigFile(ctx, "citius.yaml")
	if err != nil { log.Fatal(err) }
	cr, err := crypto.NewClientFromConfigFile(ctx, "citius.yaml")
	if err != nil { log.Fatal(err) }

	// 1. a policy: which templates keys under it may use
	if _, msg, err := pol.CreatePolicy(ctx, "prod-signing", policyDoc); err != nil {
		log.Fatal(err, msg)
	}

	// 2. a key by intent: a standard signature, no algorithm named
	key, err := km.CreateKey(ctx, keymanagement.NewCreateKeyRequest(
		"contract-signing-key", "prod-signing", scope.SignatureStandard))
	if err != nil { log.Fatal(err) }
	log.Println("template:", key.KeyMetadata.TemplateId)

	// 3. sign and verify by key name
	doc := []byte("contract v1")
	sig, err := cr.Sign(ctx, crypto.NewSignRequest("contract-signing-key", doc))
	if err != nil { log.Fatal(err) }
	v, err := cr.Verify(ctx, crypto.NewVerifyRequest(
		"contract-signing-key", doc, sig.Signature(), sig.Metadata()))
	if err != nil { log.Fatal(err) }
	log.Println("valid:", v.Valid())

	// 4. move the key to a quantum-safe template; the Sign call above stays as it is
	t, err := km.TransformKey(ctx, keymanagement.NewTransformKeyRequest(
		"contract-signing-key", scope.SignatureStandard).
		WithSecurityProperties(&common.SecurityProperties{QuantumSafe: true}))
	if err != nil { log.Fatal(err) }
	log.Println("now:", t.NewKeyMetadata.TemplateId, "version", t.NewKeyMetadata.Version)
}'''

YAML = '''default:
  endpoint: "localhost:50051"
  tls:
    insecure: true   # dev only: the local server runs without TLS
  auth:
    enabled: false
  timeout: "30s"

# add an entry for each service that the program uses; {} uses the defaults
key_management: {}
crypto: {}
crypto_policy: {}'''

UI_REPO = f'{GH}/citius-ui'
UI_DESC = 'In your browser, you create policies and keys, then use the keys to sign, verify, encrypt and decrypt. You see each request and each response, and you write no code.'

paths = f'''        <ul class="path-rows">
          <li><img class="ic ic-40 ic-ink" src="assets/icons/browser.svg" alt="" width="40" height="40"><div><a class="path-rows__name" href="{UI_REPO}">Use Citius UI</a><p>A web console for citius-server. {UI_DESC}</p></div></li>
          <li><img class="ic ic-40 ic-wide" src="assets/icons/grpc.svg" alt="" width="40" height="16"><div><a class="path-rows__name" href="#quickstart">Run the server</a><p>Run citius-server on localhost:50051, with in-memory keys and no authentication. Try it with grpcurl in five minutes.</p></div></li>
          <li><img class="ic ic-40 ic-wide" src="assets/icons/go.svg" alt="" width="40" height="15"><div><a class="path-rows__name" href="{GH}/citius-go-sdk">Call it from Go</a><p>The Go SDK gives Go clients for the services, with TLS, bearer tokens and YAML configuration.</p></div></li>
          <li><img class="ic ic-40 ic-ink" src="assets/icons/rust.svg" alt="" width="40" height="40"><div><a class="path-rows__name" href="#in-process">Link it into C</a><p>libagilecrypto runs the same API in your process. It has agc_* C headers and a Rust implementation.</p></div></li>
        </ul>'''

gs = []
gs.append(sec('paths', 'Four ways to use Citius', '''        <p>All four follow the same specification. The concepts are the same in each.</p>
''' + paths))
DEPLOY_ROWS = [
    ('1', 'Embedded', 'All four parts run in the application\'s process.', 'Available: libagilecrypto for C, and the <code>embedded</code> package of the Go SDK'),
    ('2', 'Sidecar', 'All four parts run next to the application, in their own process.', 'Available: run citius-server on the same host'),
    ('3', 'Central service', 'All four parts run in a shared service.', 'Available: citius-server, with optional token authentication (zitadel-grpc-auth)'),
    ('4a', 'Hybrid, central policy', 'Identity and policy are central. Keys and crypto stay local.', 'Design only, not built yet'),
    ('4b', 'Hybrid, central keys and policy', 'Keys are released to an attested local runtime that does the crypto.', 'Design only, not built yet'),
]
deploy_trs = '\n'.join(f'            <tr><td>{n}</td><td>{m}</td><td>{w}</td><td>{s}</td></tr>' for n, m, w, s in DEPLOY_ROWS)
if SHOW_DEPLOY:
  gs.append(sec_fig('deploy', 'Deployment modes: where each part runs', '''        <p>Citius has four parts: identity and access, policy, key management and the crypto provider. Each part can run next to the application or as a central service. The combination is the deployment mode. The application calls the same API in every mode, so you can change the mode without changing the application.</p>''',
    clip('deployment-modes', 'The four parts of Citius move between a local column next to the application and a central column: embedded, sidecar, central service, and two hybrid modes where policy, or policy and keys, are central.',
         'The five deployment modes as placements of the four parts. The application and its call never move.'),
    f'''        <div class="table-scroll"><table class="doc-table">
          <thead><tr><th scope="col"></th><th scope="col">Mode</th><th scope="col">What runs where</th><th scope="col">Today</th></tr></thead>
          <tbody>
{deploy_trs}
          </tbody>
        </table></div>'''))
QS_SERVER = """git clone https://github.com/agile-crypto/citius-server
cd citius-server
make run-dev"""

QS_POLICY = r"""jq -Rs '{name: "prod-signing", policyDocument: .}' policy.json \
  | grpcurl -plaintext -d @ localhost:50051 caas.crypto.v1.CryptoPolicyService/CreateCryptoPolicy"""

QS_KEY = r"""grpcurl -plaintext -d '{"name": "contract-signing-key", "policy": "prod-signing",
  "scopeSpec": {"signature": {"scope": "SIGNATURE_SCOPE_STANDARD"}}}' \
  localhost:50051 caas.crypto.v1.KeyManagementService/CreateKey | jq '.keyMetadata | {templateId, version}'"""

QS_SIGN = r"""grpcurl -plaintext -d '{"keyName": "contract-signing-key", "input": "Y29udHJhY3QgdjE=", "noContext": {}}' \
  localhost:50051 caas.crypto.v1.CryptoService/Sign > sig.json
jq '{keyName: "contract-signing-key", input: "Y29udHJhY3QgdjE=", signature, metadata, noContext: {}}' sig.json \
  | grpcurl -plaintext -d @ localhost:50051 caas.crypto.v1.CryptoService/Verify | jq '{valid}'"""

QS_TRANSFORM = r"""grpcurl -plaintext -d '{"name": "contract-signing-key",
  "scopeSpec": {"signature": {"scope": "SIGNATURE_SCOPE_STANDARD", "security": {"quantumSafe": true}}}}' \
  localhost:50051 caas.crypto.v1.KeyManagementService/TransformKey | jq '.keyMetadata | {templateId, version}'"""

C_PREFIX = '$HOME/.local/agilecrypto'

QS_BREW = r"""brew install go openssl@3 grpcurl jq
export PKG_CONFIG_PATH="$(brew --prefix openssl@3)/lib/pkgconfig"
"""

C_INSTALL = f"""git clone https://github.com/agile-crypto/citius-c-api
git clone https://github.com/agile-crypto/citius-rust
cd citius-rust
cargo xtask install --prefix "{C_PREFIX}"
"""

C_CMAKE = f"""cmake -S . -B build -DCMAKE_PREFIX_PATH="{C_PREFIX}"
cmake --build build"""

C_BUILD = rf"""export PKG_CONFIG_PATH="{C_PREFIX}/lib/pkgconfig"
cd examples/c
cc 02_sign_verify.c $(pkg-config --cflags --libs agilecrypto) \
  -Wl,-rpath,"{C_PREFIX}/lib" -o sign_verify
./sign_verify"""

gs.append(sec('quickstart', 'Quickstart: sign, then move the key to ML-DSA', f'''        <h3>In the browser: Citius UI</h3>
        <p><a class="link" href="{UI_REPO}">Citius UI</a> is a web console for citius-server, and the quickest way to try Citius. {UI_DESC} Its README shows how to start it, with citius-server and the sign-in service in containers.</p>
        <h3>From the command line</h3>
        <p>This quickstart takes about five minutes. You run the reference server and create a policy and a key from a scope. Then you sign, verify and move the key to a quantum-safe template.</p>
        <p>You need Go 1.26 or later, OpenSSL 3.5 or later, <a class="link" href="https://github.com/fullstorydev/grpcurl">grpcurl</a> and jq. The server build finds OpenSSL with pkg-config. On macOS with Homebrew, run these commands. Then do step 1 in the same terminal.</p>
{code(QS_BREW)}
        <p>On Linux, install the OpenSSL development package of your distribution. Make sure that its version is 3.5 or later.</p>
        <h3>1. Run citius-server</h3>
        <p>Run these commands in a terminal. The server listens for gRPC on 127.0.0.1:50051, with reflection, no authentication and no TLS. It stays in the foreground: keep this terminal open.</p>
{code(QS_SERVER)}
        <h3>2. Save the policy</h3>
        <p>Open a second terminal. Do all the subsequent steps in this terminal. Save this text as <code>policy.json</code> in the current directory:</p>
{code(POLICY)}
        <h3>3. Create the policy and the key</h3>
        <p>Create the policy. The policy lists the templates that its keys can use.</p>
{code(QS_POLICY)}
        <p>Create a key from a scope. The request asks for a standard signature and does not name an algorithm.</p>
{code(QS_KEY)}
        <p>The server selects a template from the policy:</p>
{code("""{ "templateId": "ecdsa-p256-sha256-der", "version": 1 }""")}
        <h3>4. Sign and verify</h3>
        <p>Sign the text &ldquo;contract v1&rdquo; (in base64) with the key name. Then verify the signature.</p>
{code(QS_SIGN)}
{code("""{ "valid": true }""")}
        <h3>5. Move the key to a quantum-safe template</h3>
        <p>Ask for the same scope, but quantum-safe. The Sign request does not change.</p>
{code(QS_TRANSFORM)}
{code("""{ "templateId": "ml-dsa-65", "version": 2 }""")}
        <p>Run only the Verify command of step 4 again. The old signature in <code>sig.json</code> is still valid against key version 1. A new Sign uses key version 2 and makes an ML-DSA-65 signature of 3,309 bytes.</p>
        <div class="note"><p>The server keeps keys in memory. When you restart the server, the key store is empty.</p></div>'''))
gs.append(sec('in-process', 'In-process from C', f'''        <p>libagilecrypto is the C API, written in Rust. You need a Rust toolchain, libclang for bindgen and a C compiler. The install command writes the library, the headers, a pkg-config file and a CMake package.</p>
        <h3>1. Install libagilecrypto</h3>
        <p>These commands install into your home directory, so you do not need root access. citius-rust reads the headers from the citius-c-api clone next to it.</p>
{code(C_INSTALL)}
        <h3>2. Build and run an example</h3>
        <p>Compile the sign-and-verify example from <code>examples/c/</code>. The <code>-rpath</code> option tells the program where to find the shared library at run time.</p>
{code(C_BUILD)}
{code("""created release, template ed25519
created firmware, template ecdsa-p256-prehashed-der
message signature: 64 bytes, valid=1
digest signature: 71 bytes (DER), valid=1
changed digest: AGC_ERR_CRYPTO_SIGNATURE_INVALID, valid=0""")}
        <p>The length of a DER signature can change from one run to the next. The last line is correct: the example changes the digest, so the signature is not valid.</p>
        <h3>Use CMake</h3>
        <p>Add these lines to your <code>CMakeLists.txt</code>:</p>
{code("""find_package(agilecrypto 1.0 REQUIRED)
target_link_libraries(app PRIVATE agilecrypto::agilecrypto)""")}
        <p>Tell CMake where you installed the library:</p>
{code(C_CMAKE)}
        <p>The <code>examples/c/</code> folder in citius-rust has three small programs: encrypt and decrypt, sign and verify, and a persistent key store. By default, keys stay in memory. To keep them on disk, set <code>key_store_uri</code> to a <code>file:</code> directory and supply a 32-byte wrapping key.</p>'''))
gs.append(sec('install', 'Install', f'''        <div class="table-scroll"><table class="doc-table">
          <thead><tr><th scope="col">Component</th><th scope="col">How to get it</th><th scope="col">Needs</th></tr></thead>
          <tbody>
            <tr><td>go-sdk</td><td><code>go get github.com/agile-crypto/citius-go-sdk@main</code>. There is no tagged release yet.</td><td>Go</td></tr>
            <tr><td>citius-server</td><td>Build from source with <code>make bin/caas-server</code>, or build an image with <code>make docker-build</code></td><td>Go and OpenSSL 3.5 or later, or Docker or Podman</td></tr>
            <tr><td>citius-core</td><td><code>go get github.com/agile-crypto/citius-core@v0.4.2</code></td><td>Go</td></tr>
            <tr><td>libagilecrypto</td><td><code>cargo xtask install --prefix …</code> in citius-rust</td><td>Rust, libclang, a C compiler</td></tr>
            <tr><td>agc_* headers</td><td>Installed with libagilecrypto, or read from citius-c-api</td><td>A C99 or C++11 compiler</td></tr>
            <tr><td>api (protobuf)</td><td>Run <code>./build_proto.sh</code> in <code>proto/</code>. It writes Go code, a gRPC gateway and OpenAPI files.</td><td>buf, protoc plugins</td></tr>
          </tbody>
        </table></div>
        <p>There are no prebuilt binaries, signed release archives or published container images yet. If a repository has tags, build from a tagged commit. The <a class="link" href="releases.html">releases page</a> lists the tags. The team develops and tests on macOS and Linux.</p>'''))
docs = [
    ('API design philosophy', f'{GH}/api/blob/main/proto/API_DESIGN_PHILOSOPHY.md', 'Why the API is an abstraction layer, the deployment modes and the PKCS#11 v3.2 coverage'),
    ('Scope design summary', f'{GH}/api/blob/main/docs/SCOPE_DESIGN_SUMMARY.md', 'How scopes express intent, and the limits of each scope'),
    ('C API mapping', f'{GH}/citius-c-api/blob/main/docs/C_API_MAPPING.md', 'How protobuf types map to C: slices, buffers, tribools and tagged unions'),
    ('Deliberate divergences', f'{GH}/citius-c-api/blob/main/conformance/DIVERGENCES.yaml', 'Each difference between the C API and the wire format, with its reason'),
    ('Proposed extensions', f'{GH}/citius-c-api/blob/main/docs/PROTO_RFCS.md', 'RFCs for the specification, optional through agc_ext.h'),
    ('Rust implementation notes', f'{GH}/citius-rust/blob/main/DEVIATIONS.md', 'The differences between libagilecrypto and the Go server, with reasons'),
    ('Performance summary', f'{GH}/citius-rust/blob/main/docs/performance-summary.md', 'The cost of an agc_* call compared with RustCrypto: time, memory and stack'),
    ('Go SDK architecture', f'{GH}/citius-go-sdk/blob/main/ARCHITECTURE.md', 'How the clients, requests and configuration work together'),
    ('Server README', f'{GH}/citius-server#readme', 'The current features, flags, container, optional authentication and make targets'),
]
rows = '\n'.join(f'            <li><a class="rows__name link" href="{h}">{t}</a><p>{d}</p></li>' for t, h, d in docs)
gs.append(sec('docs', 'Documentation', f'''        <p>The reference documentation is in the repositories, next to the code. It includes the commented protobuf files, the OpenAPI files from <code>build_proto.sh</code>, the Go documentation of each module and the commented C headers.</p>
        <ul class="rows doc-rows">
{rows}
        </ul>
'''))
page('get-started.html', None, 'Get started with Citius: quickstart, installation and documentation',
     'Try Citius in the browser with Citius UI, or run the reference server, create a key from a scope, sign, and move the key to ML-DSA. Or link libagilecrypto into a C program.',
     'Get started with Citius', 'Try Citius in the browser with Citius UI, or run the reference server and sign with a key that you create from a scope. You can also link the C library into your process. Then find the reference documentation.', gs, extra=CLIP_SCRIPTS if SHOW_DEPLOY else '')

# ---------------------------------------------------------------- releases.html
comp_rows = [
    ('api', f'{GH}/api', 'Protobuf specification, caas.crypto.v1', 'v0.3.0', 'v0.2.0, v0.3.0', 'defines the specification'),
    ('citius-core', f'{GH}/citius-core', 'Go domain library', 'v0.4.2', 'v0.1.0 to v0.4.2', 'v0.3.0 (citius-api-go)'),
    ('citius-server', f'{GH}/citius-server', 'Reference gRPC server', 'main', 'none yet', 'v0.3.0 (citius-api-go), core v0.4.2'),
    ('go-sdk', f'{GH}/citius-go-sdk', 'Go clients', 'main', 'none yet', 'follows api main'),
    ('citius-c-api', f'{GH}/citius-c-api', 'C headers', 'API 1.0', 'none yet', 'v0.3.0 and two RPCs from main'),
    ('citius-rust', f'{GH}/citius-rust', 'libagilecrypto', '1.0.0', 'none yet', 'citius-c-api at HEADERS_PIN'),
    ('zitadel-grpc-auth', f'{GH}/zitadel-grpc-auth', 'Optional gRPC authentication', 'main', 'none yet', 'not related to the specification'),
]
trs = '\n'.join(f'            <tr><td><a class="link" href="{h}">{n}</a></td><td>{w}</td><td><code>{v}</code></td><td>{t}</td><td>{s}</td></tr>' for n, h, w, v, t, s in comp_rows)
rel = []
rel.append(sec('status', 'Status', f'''        <p>Citius is work in progress. A beta release is planned for {BETA}. Until the beta, the specification and the components can change between versions, and no version is meant for production use.</p>'''))
rel.append(sec('components', 'Components and versions', f'''        <div class="table-scroll"><table class="doc-table">
          <thead><tr><th scope="col">Repository</th><th scope="col">What it is</th><th scope="col">Current</th><th scope="col">Tags</th><th scope="col">Specification version</th></tr></thead>
          <tbody>
{trs}
          </tbody>
        </table></div>
        <p>The server also uses these Go modules from the same organization: <code>citius-api-go</code> v0.3.0 (the generated Go code of the specification), <code>citius-provider-go</code> v0.1.0, <code>ossl-go</code> v0.1.0 (OpenSSL bindings) and <code>vault-storage</code>.</p>'''))
page('releases.html', 'releases', 'Citius releases: components and versions',
     'Every Citius component with its current version and the spec version it follows.',
     'Releases', 'Seven core repositories follow one specification. This page shows the current version of each repository and the specification version that it follows.', rel)

# ---------------------------------------------------------------- research.html
BIB = '''@inproceedings{rameshan2026magics,
  title     = {Cryptographic Agility for Applications: An Assessment Framework and Principled API Design},
  author    = {Rameshan, Navaneeth and Messmer, Gregoire},
  booktitle = {Migration and Agility in Cryptographic Systems (MAgiCS 2026)},
  editor    = {Loebenberger, Daniel and St{\\"o}ttinger, Marc},
  series    = {Communications in Computer and Information Science},
  publisher = {Springer Nature Switzerland},
  pages     = {165--185},
  year      = {2026},
  doi       = {10.1007/978-3-032-28946-9_9}
}

@misc{rameshan2026intent,
  title         = {Intent-Based Cryptographic API Design for Cryptographic Agility},
  author        = {Rameshan, Navaneeth and Messmer, Gregoire},
  year          = {2026},
  eprint        = {2606.13445},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CR},
  url           = {https://arxiv.org/abs/2606.13445}
}

@misc{rameshan2026assessment,
  title         = {An Assessment Framework for Application-Level Cryptographic Agility},
  author        = {Rameshan, Navaneeth and Messmer, Gregoire},
  year          = {2026},
  eprint        = {2606.13425},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CR},
  url           = {https://arxiv.org/abs/2606.13425}
}'''
res = []
res.append(sec('magics', 'Cryptographic Agility for Applications: An Assessment Framework and Principled API Design', '''        <p class="muted-meta">Navaneeth Rameshan and Gregoire Messmer. MAgiCS 2026, the first workshop on Migration and Agility in Cryptographic Systems, Rome, 10 May 2026, co-located with Eurocrypt 2026. Communications in Computer and Information Science, Springer, 2026, pages 165–185.</p>
        <blockquote class="abstract"><p>The impending post-quantum cryptographic transition requires replacing algorithms across entire software portfolios, yet no systematic method exists for decomposing cryptographic agility into assessable dimensions. … These gaps are independent and individually sufficient to prevent agile migration, explaining why post-quantum transition remains a code-change problem despite decades of API progress.</p></blockquote>
        <p>This peer-reviewed paper has the seven-dimension assessment framework, the thirteen design principles and the evaluation of six systems: PKCS#11, OpenSSL 3.0, JCA, Google Tink, AWS KMS and HashiCorp Vault Transit.</p>
        <div class="btn-row"><a class="btn btn--secondary" href="https://doi.org/10.1007/978-3-032-28946-9_9">Read the workshop paper</a><a class="link" href="https://magics-workshop.cs.hs-rm.de/">About the MAgiCS workshop</a></div>
'''))
res.append(sec('assessment', 'An Assessment Framework for Application-Level Cryptographic Agility', '''        <p class="muted-meta">Navaneeth Rameshan and Gregoire Messmer, IBM Research Europe, Zurich. arXiv:2606.13425, cs.CR, 11 June 2026.</p>
        <blockquote class="abstract"><p>We introduce a component-based assessment framework that characterizes application-level cryptographic agility along seven orthogonal dimensions: three coupling dimensions that measure what the application code knows about algorithms and providers, a cross-cutting decoupling mechanism, a governance authority dimension, and two agility enablers that measure actual migration capability.</p></blockquote>
        <div class="btn-row"><a class="btn btn--secondary" href="https://arxiv.org/abs/2606.13425">Read the framework paper</a><a class="link" href="https://arxiv.org/pdf/2606.13425">Download the PDF</a></div>
'''))
res.append(sec('design', 'Intent-Based Cryptographic API Design for Cryptographic Agility', '''        <p class="muted-meta">Navaneeth Rameshan and Gregoire Messmer, IBM Research Europe, Zurich. arXiv:2606.13445, cs.CR, 11 June 2026.</p>
        <blockquote class="abstract"><p>As organizations move toward post-quantum cryptography, they face the major challenge of updating cryptographic algorithms across large, complex software portfolios. However, most cryptographic APIs in use today were designed around specific algorithms. … With this approach, updating cryptography becomes an operational process without the need to rewrite application code.</p></blockquote>
        <div class="btn-row"><a class="btn btn--secondary" href="https://arxiv.org/abs/2606.13445">Read the design paper</a><a class="link" href="https://arxiv.org/pdf/2606.13445">Download the PDF</a></div>
        <h3>Contributions of the paper</h3>
        <ul>
          <li>Thirteen design principles, from five properties: abstraction, stability, temporal flexibility, separation and extensibility.</li>
          <li>A scope vocabulary that names intent. Key creation does not name an algorithm.</li>
          <li>Two separate registries: one for templates and one for providers.</li>
          <li>A policy abstraction with two-phase evaluation. It does not set a policy format.</li>
          <li>Three types of key evolution: rotation, transformation and migration. Each key keeps its version history.</li>
        </ul>
        <p>The paper ends with a full migration scenario. The post-quantum transition is an operational procedure, and the application code does not change.</p>'''))
res.append(sec('talks', 'Talks', '''        <h3>A Framework for Cryptographic Agility</h3>
        <p class="muted-meta">Navaneeth Rameshan. <a href="https://pkic.org/events/2025/pqc-conference-kuala-lumpur-my/">PKI Consortium Post-Quantum Cryptography Conference</a>, Kuala Lumpur, Malaysia, 29 October 2025.</p>
        <p>How to design cryptographic systems for the post-quantum transition with four building blocks: abstraction, policy, key lifecycle management and pluggable back ends. The design is modular, and a system can add agility one level at a time.</p>
        <div class="btn-row"><a class="btn btn--secondary" href="https://www.youtube.com/watch?v=F3f0IrlIkMs">Watch the talk</a><a class="link" href="https://pkic.org/events/2025/pqc-conference-kuala-lumpur-my/WED_B_1200_navaneeth-rameshan_a-framework-for-cryptographic-agility_merged.pdf">Download the slides (PDF)</a></div>'''))
res.append(sec('cite', 'How to cite', f'''        <p>If you use Citius or its design in your work, cite the design paper. For the assessment and the comparison of existing APIs, cite the framework paper. For a single peer-reviewed reference, cite the MAgiCS paper.</p>
{code(BIB)}
        <p>This page will list new papers and talks when they are published.</p>'''))
page('research.html', 'research', 'Citius research: papers and talks on cryptographic agility, and how to cite them',
     'The papers and talks that are the basis of Citius: a MAgiCS 2026 workshop paper, a framework that assesses cryptographic agility in six APIs, the design of the intent-based API, and a PKI Consortium talk.',
     'Research behind Citius', 'Three IBM Research papers are the basis of Citius. The MAgiCS 2026 workshop paper is peer reviewed. Of the two arXiv papers, the first measures how difficult an algorithm change is with current cryptographic APIs, and the second designs the API that Citius implements.', res)

# ---------------------------------------------------------------- contribute.html
con = []
con.append(sec('ways', 'Ways to contribute', '''        <ul>
          <li><b>Report a bug or a missing feature.</b> Open an issue on the related repository. Include the component, the version and the platform.</li>
          <li><b>Add a provider or a template.</b> Write a new backend for citius-server, or a catalog entry with its security properties.</li>
          <li><b>Write a client in another language.</b> Use the protobuf specification. The Go SDK is an example.</li>
          <li><b>Improve the documentation.</b> There are no guides yet for policies, the key lifecycle or post-quantum migration. You can write them.</li>
          <li><b>Do research.</b> You can review and extend the assessment framework and the design principles.</li>
        </ul>'''))
con.append(sec('setup', 'Development setup', f'''        <h3>citius-server (Go)</h3>
{code("""make build      # compile all packages
make test       # unit tests
make test-race  # with the race detector
make lint       # golangci-lint and buf lint
make ci         # lint, race tests and smoke tests, required before a merge""")}
        <h3>citius-rust (Rust and C)</h3>
{code("""cargo test --workspace   # unit, architecture and header-pin tests
cargo xtask test-c       # rebuild the library, run the C tests without and with ASan+UBSan
cargo xtask all          # test-c, Miri, TSan and the Go interoperability tests
git config core.hooksPath .githooks   # pre-push: clippy, tests, test-c""")}
        <p>Miri and TSan need a nightly toolchain in addition to the default toolchain: <code>rustup toolchain install nightly --component miri --component rust-src</code>. The interoperability tests need Go and a citius-server clone in the same parent folder.</p>
        <h3>citius-c-api (headers)</h3>
{code("""cmake -S . -B build
cmake --build build      # fails if any header does not compile on its own
ctest --test-dir build --output-on-failure""")}
        <h3>api (protobuf)</h3>
{code("""cd proto && ./build_proto.sh   # Go, gRPC gateway and OpenAPI output""")}'''))
con.append(sec('spec-changes', 'Changes to the specification', '''        <p>Four implementations follow the protobuf specification, so each change to it starts as a proposal. Write the proposal as an RFC in the style of <a class="link" href="https://github.com/agile-crypto/citius-c-api/blob/main/docs/PROTO_RFCS.md">PROTO_RFCS.md</a>. Then open an issue on the api repository. Proposed C functions stay in <code>agc_ext.h</code>, behind <code>AGC_ENABLE_PROPOSED_EXTENSIONS</code>, until the specification includes them.</p>
        <p>An automatic check compares the C headers with a pinned copy of the specification. Each RPC must map to exactly one C function. <code>DIVERGENCES.yaml</code> records each intentional difference and its reason.</p>'''))
con.append(sec('security', 'Report a vulnerability', f'''        <p>Do not report security problems in public issues. Use the private vulnerability reporting of GitHub on the affected repository: open Security, then Report a vulnerability. Include the component, the version or commit, and the steps to reproduce the problem.</p>
        <p>Citius is a research prototype and work in progress: a beta release is planned for {BETA}. Do not use it in production. There is no commitment to a response time yet.</p>'''))
con.append(sec('community', 'Community and support', '''        <p>Send questions, ideas and bug reports as issues on the related repository at <a class="link" href="https://github.com/agile-crypto">github.com/agile-crypto</a>. All code is under the Apache License 2.0.</p>
        <p>The repositories do not have a contributing guide, a code of conduct or contributor terms yet. This page will link to them when they are available.</p>'''))
page('contribute.html', 'contribute', 'Contributing to Citius: setup, specification changes and security',
     'How to contribute to Citius: ways to help, the setup for each repository, the procedure for specification changes and how to report a vulnerability.',
     'Contributing to Citius', 'You can open issues and pull requests on every repository. This page shows the setup for each repository, the procedure for a specification change and how to report a vulnerability.', con)

# ---------------------------------------------------------------- templates.html
# facts from api/proto/standard_algorithms.json v0.2.1 (72 templates: 64 ACTIVE, 8 ACCEPTABLE), the ml-dsa-65
# entry, types/templates.proto (TemplateStatus) and services/discovery_service.proto
ENTRY_ROWS = [
    ('Identity', '<code>ml-dsa-65</code>, ML-DSA-65', 'The name a policy lists and a key records'),
    ('Algorithm', 'ML-DSA, parameter set 65, OID 2.16.840.1.101.3.4.3.18, FIPS 204', 'What a provider must implement'),
    ('Purposes', 'Standard signature and signature with a context, each with sign and verify', 'What the scope of a request is matched against'),
    ('Security', '192-bit, NIST level 3, quantum-safe, NIST approved, FIPS approved', 'What security filters are matched against, for each purpose'),
    ('Guarantees', 'EUF-CMA and SUF-CMA, integrity, authenticity, non-repudiation', 'What a caller can rely on'),
    ('Status', 'Active', 'Whether new keys should use it'),
    ('Inventory', 'CycloneDX: family ML-DSA, sign and verify, quantum security level 3', 'What a cryptographic bill of materials (CBOM) records'),
]
entry_trs = '\n'.join(f'            <tr><th scope="row">{a}</th><td>{b}</td><td>{c}</td></tr>' for a, b, c in ENTRY_ROWS)
STATUS_ROWS = [
    ('Active', '64', 'Recommended for new keys.'),
    ('Acceptable', '8', 'Still supported, with advice to move. For example, RSA PKCS#1 v1.5: <q>Prefer RSA-PSS for new applications</q>. AES-CBC and AES-CTR are in this group too.'),
    ('Deprecated, forbidden, experimental', '0', 'Defined in the specification. A deprecated template must carry a deprecation notice.'),
]
status_trs = '\n'.join(f'            <tr><td>{a}</td><td>{b}</td><td>{c}</td></tr>' for a, b, c in STATUS_ROWS)
DISCOVER = """# every template that can sign messages and is quantum-safe
grpcurl -plaintext -d '{"scopeSpec": {"signature": {"scope": "SIGNATURE_SCOPE_STANDARD",
  "security": {"quantumSafe": true}}}}' \\
  localhost:50051 caas.crypto.v1.AlgorithmDiscoveryService/ListTemplates

# one entry, with all that the catalog knows about it
grpcurl -plaintext -d '{"templateId": "ml-dsa-65"}' \\
  localhost:50051 caas.crypto.v1.AlgorithmDiscoveryService/GetTemplate"""
tp = []
tp.append(sec_fig('entry', 'A template is what Citius knows about one algorithm', f'''        <p>The catalog has 72 templates. Each template describes one algorithm with fixed parameters: what it is, which purposes it serves, how strong it is, which standards approve it and how an inventory records it. Applications never name a template. They state a purpose, and Citius looks the answer up in the catalog.</p>''',
    clip('template-entry', 'The catalog entry ml-dsa-65. The request parts Sign messages and Quantum-safe match its purposes and security rows; the crypto inventory reads its CycloneDX row.',
         'The entry for ml-dsa-65. The request matches two rows; the crypto inventory reads a third.'),
    f'''        <div class="table-scroll"><table class="doc-table">
          <thead><tr><th scope="col">Row</th><th scope="col">ml-dsa-65</th><th scope="col">Used for</th></tr></thead>
          <tbody>
{entry_trs}
          </tbody>
        </table></div>
        <p>The same entry feeds the key's metadata, the policy checks and the inventory, so they cannot disagree. The whole catalog is one file in the specification: <a class="link" href="{GH}/api/blob/main/proto/standard_algorithms.json">standard_algorithms.json</a>.</p>'''))
tp.append(sec_fig('selection', 'From intent to template', '''        <p>When you create a key, each part of the request is a check that a template must pass. The request below asks to sign messages, quantum-safe, under the policy <code>demo-signing-policy</code>.</p>''',
    clip('intent-to-template', 'Four boxes from left to right: the catalog with 72 templates, 19 that can sign messages, 9 that are also quantum-safe, and 1 that is also in the policy: ML-DSA-65.',
         'Each part of the request narrows the catalog: 72 templates, 19, 9, then 1.'),
    '''        <ol class="steps">
          <li><b>The purpose.</b> The scope (here a standard signature) must match one of the template's purposes. 19 templates can sign messages.</li>
          <li><b>The filters.</b> Security filters (here quantum-safe) are checked against that purpose. 9 templates remain: ML-DSA, SLH-DSA and hybrids with ML-DSA-65.</li>
          <li><b>The policy.</b> The policy lists the templates that its keys may use, in order. The first one that passes every check is chosen: here ML-DSA-65. A policy without a list allows the whole catalog.</li>
          <li><b>The provider.</b> A template is chosen only if a provider can run it and meets the provider requirements of the policy and the request, such as a FIPS 140 module. Citius then places the key on such a provider.</li>
        </ol>
        <p>The response names the template and the key version. To move the key later, you change the policy or call TransformKey with new filters. The same checks choose the new template, and the application's calls do not change.</p>'''))
tp.append(sec('status', 'Status and advice', f'''        <p>Each template has a status, so the catalog can steer keys away from an algorithm before it is withdrawn.</p>
        <div class="table-scroll"><table class="doc-table">
          <thead><tr><th scope="col">Status</th><th scope="col">Templates</th><th scope="col">Meaning</th></tr></thead>
          <tbody>
{status_trs}
          </tbody>
        </table></div>'''))
tp.append(sec('discover', 'Ask the catalog', f'''        <p>AlgorithmDiscoveryService answers questions in the same terms as a key request: ListTemplates takes a purpose with filters, a list of statuses and required standards; GetTemplate returns one entry; ListScopes lists the purposes. With the <a class="link" href="get-started.html#quickstart">quickstart server</a> running:</p>
{code(DISCOVER)}'''))
page('templates.html', None, 'Citius templates: the algorithm catalog and how an intent selects a template',
     'What a Citius template records about an algorithm, how a key request narrows the catalog to one template, template status, and how to query the catalog.',
     'Templates and algorithm selection', 'A template is the catalog entry for one algorithm. A key request states a purpose and filters, the policy lists what is allowed, and Citius selects the template.', tp, extra=CLIP_SCRIPTS)
print('built 5 pages')
