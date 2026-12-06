"""Turn subjects/<id>/notes/*.md into JS bundles the offline study hub can load.

Usage:  python3 tools/build_notes.py            (all subjects)
        python3 tools/build_notes.py compiler-design

For every notes/NN-slug.md it writes notes/NN-slug.js:
    window.registerNotes('<subject>', 'NN-slug', {title, html, sections, revision})
`revision` holds the HTML of the One-day / Two-hour / Thirty-minute sections so
the hub can assemble the short revision sheets. JS (not fetch) keeps file://
pages working in every browser. Requires the `markdown` package.
"""
import json
import re
import sys
from pathlib import Path

import markdown

ROOT = Path(__file__).resolve().parent.parent
TIERS = {
    'day': 'One-day revision',
    'hours': 'Two-hour revision',
    'minutes': 'Thirty-minute revision',
}
DETAILS = re.compile(r'<details>\s*<summary>(.*?)</summary>(.*?)</details>', re.S)


def slugify(text):
    text = re.sub(r'<[^>]+>', '', text).lower()
    text = re.sub(r'[^\w\s-]', '', text)
    return re.sub(r'[\s_-]+', '-', text).strip('-')


LIST_ITEM = re.compile(r'^\s*([-*+]|\d+[.)])\s')


def loosen_lists(md_text):
    """Python-Markdown needs a blank line before a list; authors often omit it."""
    out, fenced, prev = [], False, ''
    for line in md_text.split('\n'):
        if line.lstrip().startswith('```'):
            fenced = not fenced
        if (not fenced and LIST_ITEM.match(line) and prev.strip()
                and not LIST_ITEM.match(prev) and not prev.startswith((' ', '\t', '>', '|'))):
            out.append('')
        out.append(line)
        prev = line
    return '\n'.join(out)


def render(md_text):
    """Render Markdown; <details> bodies are rendered as Markdown too."""
    md_text = loosen_lists(md_text)
    stash = []

    def keep(match):
        inner = render(match.group(2))
        stash.append(f'<details><summary>{match.group(1)}</summary>\n{inner}\n</details>')
        return f'\n\nDETAILSBLOCK{len(stash) - 1}\n\n'

    text = DETAILS.sub(keep, md_text)
    html = markdown.markdown(
        text,
        extensions=['tables', 'fenced_code', 'toc', 'sane_lists'],
        extension_configs={'toc': {'slugify': lambda value, sep: slugify(value)}},
    )
    for index, block in enumerate(stash):
        html = re.sub(rf'<p>DETAILSBLOCK{index}</p>', lambda _m, b=block: b, html)
    return html


# ---------- decorate: turn authoring conventions into callouts ----------
# See research/ux-council/unified-spec.md §5–6. Works on the HTML that render()
# returns, so the Markdown chapters need no edits. Pure function of its input,
# so rebuilding is idempotent.
CITE = re.compile(r'\[((?:Lecture|Lec\d|Notebook|Contest|Mid-Sem|Re-Mid)[^\]]*)\]')
CITE_SPAN = r'<span class="cite">\[[^\]]*\]</span>'
SOURCES = re.compile(r'<blockquote>\s*<p>Sources:.*?</blockquote>\s*', re.S)
BQ_CALLOUT = re.compile(
    r'<blockquote>\s*<p><strong>(Analogy[^<]*?|Yaad rakho|Exam tip[^<]*?)[.:]?</strong>(.*?)</blockquote>', re.S)
P_MEANING = re.compile(r'<p>(?:<strong>Plain meaning[.:]?</strong>|Plain meaning(?=\s*(?:<span class="cite">|[.:])))')
P_EXAM = re.compile(r'<p><strong>(Exam tip[^<]*?|Exam definitions?|Exam name|Exam notation)[.:]?</strong>')
LEAD_REST = re.compile(r'\s*(' + CITE_SPAN + r')?\s*[.:]?\s*')
TIER_LI = re.compile(r'<li>(?:<strong>([^<]*)</strong>|((?:Top )?[Tt]raps?:))')


def wrap_cites(html):
    """Mute bracketed course citations, outside <pre> blocks."""
    parts = re.split(r'(<pre[\s>].*?</pre>)', html, flags=re.S)
    return ''.join(p if p.startswith('<pre') else CITE.sub(r'<span class="cite">[\1]</span>', p) for p in parts)


def depth(html, pos, tag):
    before = html[:pos]
    return len(re.findall(rf'<{tag}[\s>]', before)) - before.count(f'</{tag}>')


def element_end(html, start, tag):
    """Index just past the element of type `tag` that opens at `start` (handles nesting)."""
    level, i = 0, start
    pattern = re.compile(rf'<(/?){tag}[\s>]')
    for m in pattern.finditer(html, start):
        level += -1 if m.group(1) else 1
        if level == 0:
            return html.index('>', m.end() - 1) + 1
    return len(html)


def label(text, cite=''):
    return f'<p class="callout-label">{text}{(" " + cite) if cite else ""}</p>'


def callout_blockquotes(html):
    def repl(m):
        lead, body = m.group(1).strip(), m.group(2)
        kind = 'exam' if lead.startswith('Exam tip') else 'aside'
        rest = LEAD_REST.match(body)
        cite = rest.group(1) or ''
        body = body[rest.end():]
        if re.match(r'\s*</p>', body):
            body = re.sub(r'^\s*</p>', '', body)  # the lead was the whole first paragraph
        else:
            body = '<p>' + body
        return f'<aside class="callout callout--{kind}">{label(lead, cite)}{body.strip()}</aside>'
    return BQ_CALLOUT.sub(repl, html)


def callout_paragraphs(html, pattern, kind, name):
    out, pos = [], 0
    for m in pattern.finditer(html):
        if m.start() < pos:
            continue
        if any(depth(html, m.start(), t) for t in ('aside', 'blockquote', 'li', 'table')):
            continue
        end = element_end(html, m.start(), 'p')
        para = html[m.end():end]          # text after the lead, ending in </p>
        rest = LEAD_REST.match(para)
        cite = rest.group(1) or ''
        text = para[rest.end():]
        first = '' if text.strip() == '</p>' else '<p>' + text
        nxt = re.match(r'\s*<(ul|ol)[\s>]', html[end:])
        if nxt and (not first or re.search(r':\s*</p>$', first)):
            lend = element_end(html, end + nxt.start(1) - 1, nxt.group(1))
            first += html[end:lend]
            end = lend
        lab = name if isinstance(name, str) else name(m)
        out.append(html[pos:m.start()])
        out.append(f'<aside class="callout callout--{kind}">{label(lab, cite)}{first}</aside>')
        pos = end
    out.append(html[pos:])
    return ''.join(out)


def wrap_section(segment, kind, name, extra=''):
    head_end = segment.index('</h2>') + len('</h2>')
    body = segment[head_end:].strip()
    if not body:
        return segment
    cls = f'callout callout--{kind}{(" " + extra) if extra else ""}'
    return f'{segment[:head_end]}\n<div class="{cls}">{label(name)}{body}</div>\n'


def decorate(html, tier=False):
    html = wrap_cites(html)
    sources = SOURCES.search(html)
    if sources:
        html = html[:sources.start()] + html[sources.end():]
    segments = re.split(r'(?=<h2[\s>])', html)
    for k, seg in enumerate(segments):
        if seg.startswith('<h2 id="traps"'):
            segments[k] = wrap_section(seg, 'trap', 'Traps')
        elif seg.startswith('<h2 id="exam-recipe"'):
            segments[k] = wrap_section(seg, 'exam', 'Exam recipe', 'recipe')
        else:
            seg = callout_blockquotes(seg)
            seg = callout_paragraphs(seg, P_MEANING, 'meaning', 'Meaning')
            seg = callout_paragraphs(seg, P_EXAM, 'exam',
                                     lambda m: 'Exam tip' + m.group(1)[8:] if m.group(1).startswith('Exam tip') else 'Exam form')
            segments[k] = seg
    html = ''.join(segments)
    if tier:
        # Revision bullets led by "Top traps:" / "... recipe:" get the matching mark.
        def li(m):
            text = m.group(1) or m.group(2)
            lead = text.lower()
            kind = ('trap' if any(w in lead for w in ('trap', 'mistake', 'pitfall')) else
                    'exam' if any(w in lead for w in ('recipe', 'answer key', 'exam', 'write', 'paper', 'mark')) else '')
            return f'<li class="callout-li callout-li--{kind}"><strong>{text}</strong>' if kind else m.group(0)
        html = TIER_LI.sub(li, html)
        # Unlabelled bullets (30-minute sheets): an instruction about what to write is exam-blue,
        # a warning is trap-rose. Plain facts stay plain so the marks keep meaning something.
        def plain_li(m):
            body = m.group(1)
            text = re.sub(r'<[^>]+>', '', body).strip().lower()[:60]
            if re.match(r'(end every|write|always write|in the exam|exam:|answer:|state |justify)', text):
                return f'<li class="callout-li callout-li--exam">{body}'
            if re.match(r"(trap|don't|do not|never|careful|common mistake|not )", text):
                return f'<li class="callout-li callout-li--trap">{body}'
            return m.group(0)
        html = re.sub(r'<li>(?!<strong>)((?:(?!</li>|<li>).)*)', plain_li, html, flags=re.S)
    if sources:
        inner = re.sub(r'^<blockquote>\s*|\s*</blockquote>\s*$', '', sources.group(0).strip())
        html = html.rstrip() + f'\n<details class="sources"><summary>Where this comes from</summary>\n{inner}\n</details>'
    return html


def split_sections(md_text):
    """Return (title, preamble, [(heading, body)]) for level-2 headings."""
    title_match = re.search(r'^# (.+)$', md_text, re.M)
    title = title_match.group(1).strip() if title_match else 'Untitled'
    parts = re.split(r'^## (.+)$', md_text, flags=re.M)
    preamble = parts[0]
    sections = [(parts[i].strip(), parts[i + 1]) for i in range(1, len(parts), 2)]
    return title, preamble, sections


def build_file(subject, path):
    md_text = path.read_text(encoding='utf-8')
    title, _preamble, sections = split_sections(md_text)
    html = render(md_text)
    # Strip the H1: the hub prints the title itself.
    html = re.sub(r'^<h1[^>]*>.*?</h1>\s*', '', html, count=1, flags=re.S)
    html = decorate(html)
    toc = []
    for heading, body in sections:
        entry = {'id': slugify(heading), 'title': heading, 'children': []}
        for sub in re.findall(r'^### (.+)$', body, re.M):
            entry['children'].append({'id': slugify(sub), 'title': sub.strip()})
        toc.append(entry)
    revision = {}
    for key, name in TIERS.items():
        for heading, body in sections:
            if heading.lower() == name.lower():
                revision[key] = decorate(render(body), tier=True)
    payload = {'title': title, 'html': html, 'sections': toc, 'revision': revision}
    out = path.with_suffix('.js')
    out.write_text(
        '// Generated by tools/build_notes.py from ' + path.name + '. Do not edit.\n'
        f'window.registerNotes({json.dumps(subject)}, {json.dumps(path.stem)}, '
        + json.dumps(payload, ensure_ascii=False) + ');\n',
        encoding='utf-8',
    )
    return out, len(toc), list(revision)


def main():
    wanted = sys.argv[1:]
    subjects = [p for p in (ROOT / 'subjects').iterdir() if p.is_dir()]
    for subject_dir in sorted(subjects):
        if wanted and subject_dir.name not in wanted:
            continue
        for md in sorted((subject_dir / 'notes').glob('*.md')):
            out, count, tiers = build_file(subject_dir.name, md)
            print(f'{out.relative_to(ROOT)}: {count} sections, revision tiers {tiers}')


if __name__ == '__main__':
    main()
