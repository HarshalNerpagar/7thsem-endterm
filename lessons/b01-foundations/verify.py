"""Check every regex, set and token answer shown in the b01 lesson and film.

Run: python3 lessons/b01-foundations/verify.py   (prints OK lines; asserts on any mismatch)
Course notation is translated to Python `re`: | union, juxtaposition concat, * star,
digit+ = one or more, ( ... )? optional. Language equality is checked by brute force
over every string up to length 7.
"""
import itertools
import re

ok = lambda msg: print("OK ", msg)


def lang(pattern, alphabet, n=7):
    rx = re.compile(pattern)
    return {"".join(w) for k in range(n + 1) for w in itertools.product(alphabet, repeat=k)
            if rx.fullmatch("".join(w))}


def same(p, q, alphabet="ab"):
    return lang(p, alphabet) == lang(q, alphabet)


def matches(pattern, yes, no):
    rx = re.compile(pattern)
    for s in yes:
        assert rx.fullmatch(s), (pattern, s, "should match")
    for s in no:
        assert not rx.fullmatch(s), (pattern, s, "should NOT match")
    ok(f"{pattern}: in {yes}  out {no}")


# Identifier: letter(letter|digit)*  (Lecture 03 p. 17)
ID = r"[A-Za-z]([A-Za-z]|[0-9])*"
matches(ID, ["newval", "oldval", "x", "count2", "x1", "if", "iffy"], ["2x", "new@val", "", "_x"])
# Paper variant (new example): underscore allowed anywhere, letter or _ first
ID_U = r"([A-Za-z]|_)([A-Za-z]|[0-9]|_)*"
matches(ID_U, ["_tmp", "count_2", "total", "x"], ["2x", "", "a-b"])

# Unsigned number: digits (. digits)? (E (+|-)? digits)?  (Lecture 03 pp. 17, 21)
NUM = r"[0-9]+(\.[0-9]+)?(E(\+|-)?[0-9]+)?"
matches(NUM, ["12", "3.14", "6E4", "1.5E-3", "0.001", "2.5E1", "25E-1", "10"],
        [".5", "12.", "1E", "1.5E", "E4", "2.", ".25", "1.5E-", "12.E3"])
# Mid-Sem A Q2 TEST ITEM 1 answer in Lex: [0-9]+(\.[0-9]+)?
MIDNUM = r"[0-9]+(\.[0-9]+)?"
matches(MIDNUM, ["5", "42", "3.25"], ["5.", ".5", "3.2.1", "1E3"])

# Precedence: ab*|c = (a(b)*)|(c)
assert same(r"ab*|c", r"(a(b)*)|(c)", "abc")
matches(r"ab*|c", ["a", "ab", "abb", "c"], ["abab", "ac", "", "bc"])
# ab* vs (ab)*
matches(r"ab*", ["a", "abb"], ["abab", ""])
matches(r"(ab)*", ["", "ab", "abab"], ["abb", "a"])
assert not same(r"ab*", r"(ab)*")
ok("ab* differs from (ab)*  (abb in first only, abab and ε in second only)")
# a|b* vs (a|b)*
matches(r"a|b*", ["a", "", "b", "bbb"], ["ab", "ba", "aa"])
matches(r"(a|b)*", ["", "ab", "ba", "aa", "abba"], [])
# starts with a / ends with a (Lecture 02 p. 10)
matches(r"a(a|b)*", ["a", "aa", "ab", "aba", "abb"], ["", "b", "ba", "bab"])
matches(r"(a|b)*a", ["a", "aa", "ba", "aaa", "aba", "bba"], ["", "ab", "bb", "aabb"])
# check-question regexes: ends in a (accepted typed forms are equivalent)
for alt in [r"(a|b)*a", r"(b|a)*a", r"(a*b*)*a", r"(a|b)*(a)"]:
    assert same(alt, r"(a|b)*a"), alt
ok("typed answers for 'ends in a' are equivalent")
# Binary strings that end in 1 (language example on the board)
matches(r"(0|1)*1", ["1", "01", "11", "001"], ["", "0", "10"])

# Language operations (Lecture 02 p. 9) and check variants
L1, L2 = ["a", "b", "c", "d"], ["1", "2"]
cat = {x + y for x in L1 for y in L2}
assert cat == {"a1", "a2", "b1", "b2", "c1", "c2", "d1", "d2"} and len(cat) == 8
assert set(L1) | set(L2) == {"a", "b", "c", "d", "1", "2"}
assert len({"".join(w) for w in itertools.product(L1, repeat=3)}) == 64
ok("L1L2 has 8 strings, L1 ∪ L2 has 6, L1³ has 64")
X, Y = ["x", "y"], ["0", "1", "2"]
assert len({a + b for a in X for b in Y}) == 6
assert {a + b for a in X for b in X} == {"xx", "xy", "yx", "yy"}
ok("check: {x,y}{0,1,2} has 6 strings; {x,y}² has 4")
# Σ = {0,1}: Σ² and |Σ^n|
assert {"".join(w) for w in itertools.product("01", repeat=2)} == {"00", "01", "10", "11"}
ok("Σ² over {0,1} = {00, 01, 10, 11}")
# L* vs L+ for L = {a, b}
assert "" in lang(r"(a|b)*", "ab") and "" not in lang(r"(a|b)+", "ab")
assert "" in lang(r"(ab)*", "ab") and "" not in lang(r"(ab)+", "ab")
ok("ε ∈ L*, ε ∉ L+ for L = {a,b} and L = {ab}")
# L+ contains ε when L does: L = {ε, a}
assert "" in lang(r"(a?)+", "a")
ok("L+ contains ε when ε ∈ L")
# string concatenation
x, y = "01", "10"
assert x + y == "0110" and y + x == "1001" and x + y != y + x and "" + x == x
ok("xy = 0110, yx = 1001, εx = x")

# Algebraic laws by brute force (Lecture 03 p. 26) with r=a, s=b, t=ab
laws = {
    "r|s = s|r": (r"a|b", r"b|a"),
    "r|(s|t) = (r|s)|t": (r"a|(b|ab)", r"(a|b)|ab"),
    "(rs)t = r(st)": (r"(ab)(ab)", r"a(bab)"),
    "r(s|t) = rs|rt": (r"a(b|ab)", r"ab|aab"),
    "εr = r": (r"(?:)a", r"a"),
    "(r*)* = r*": (r"(a*)*", r"a*"),
    "r*r* = r*": (r"a*a*", r"a*"),
    "(r|ε)* = r*": (r"(a|)*", r"a*"),
    "(a|b)* = (a*b*)*  (new example)": (r"(a|b)*", r"(a*b*)*"),
}
for name, (p, q) in laws.items():
    assert same(p, q), name
    ok("law " + name)
assert not same(r"ab", r"ba")
ok("rs ≠ sr: ab ≠ ba")
# abba split into a*b* blocks
blocks = ["ab", "b", "a"]
assert "".join(blocks) == "abba" and all(re.fullmatch(r"a*b*", b) for b in blocks)
ok("abba = (ab)(b)(a), each block in a*b*")
# a^n b^n: no regex in this small family matches exactly; show sample members
anbn = {"a" * n + "b" * n for n in range(4)}
assert anbn == {"", "ab", "aabb", "aaabbb"}
assert not same(r"a*b*", r"(ab)*") and "aab" in lang(r"a*b*", "ab")
ok("a*b* also accepts aab, so it is not aⁿbⁿ")


# A tiny lexer with keyword priority and longest match (Lecture 03 pp. 20-22)
KEYWORDS = {"if", "then", "else"}
RULES = [  # (token, regex)
    ("ws", r"[ \t\n]+"), ("num", NUM), ("id", ID),
    ("relop", r"<=|<>|>=|<|>|="), ("assgop", r":="), ("add", r"\+"), ("mul", r"\*"),
    ("semi", r";"), ("lparen", r"\("), ("rparen", r"\)"),
]
RELOP = {"<": "LT", "<=": "LE", "=": "EQ", "<>": "NE", ">": "GT", ">=": "GE"}


def lex(text, assign_is_equals=False):
    out, i, table = [], 0, []
    while i < len(text):
        best = None
        for name, rx in RULES:
            m = re.compile(rx).match(text, i)
            if m and m.end() > i and (best is None or m.end() > best[1]):
                best = (name, m.end())
        if best is None:
            out.append(("ERROR", text[i]))
            i += 1
            continue
        name, end = best
        lexeme = text[i:end]
        i = end
        if name == "ws":
            continue
        if name == "id" and lexeme in KEYWORDS:
            out.append((lexeme, "-"))
        elif name == "id":
            if lexeme not in table:
                table.append(lexeme)
            out.append(("id", table.index(lexeme) + 1))
        elif name == "num":
            out.append(("num", lexeme))
        elif name == "relop" and lexeme == "=" and assign_is_equals:
            out.append(("assgop", "-"))
        elif name == "relop":
            out.append(("relop", RELOP[lexeme]))
        else:
            out.append((name, "-"))
    return out, table


toks, table = lex("newval = oldval + 12", assign_is_equals=True)
assert toks == [("id", 1), ("assgop", "-"), ("id", 2), ("add", "-"), ("num", "12")], toks
assert table == ["newval", "oldval"]
ok(f"anchor tokens {toks}")
toks, _ = lex("= newval 12 + oldval", assign_is_equals=True)
assert all(t[0] != "ERROR" for t in toks) and len(toks) == 5
ok("scrambled line still lexes into 5 tokens (lexer does not check order)")
toks, _ = lex("new@val = oldval + 12", assign_is_equals=True)
assert ("ERROR", "@") in toks
ok("new@val gives a lexical error at @")
toks, table = lex("if x1 <= 3.5 then y")
assert toks == [("if", "-"), ("id", 1), ("relop", "LE"), ("num", "3.5"), ("then", "-"), ("id", 2)], toks
ok(f"if x1 <= 3.5 then y -> {toks}")
toks, _ = lex("iffy")
assert toks == [("id", 1)]
ok("iffy is one id (longest match beats keyword if)")
toks, _ = lex("a<=b")
assert toks == [("id", 1), ("relop", "LE"), ("id", 2)]
ok("a<=b is 3 tokens; <= is one relop LE")
toks, table = lex("count = count + 1", assign_is_equals=True)
assert len(toks) == 5 and table == ["count"] and toks[0] == toks[2] == ("id", 1)
ok("count = count + 1: 5 tokens, both counts point to entry 1")
# Paper line (new example)
toks, table = lex("if count2 >= 10 then total = total + 2.5E1 ;")
toks = [("assgop", "-") if t == ("relop", "EQ") else t for t in toks]  # '=' after then is assignment
assert toks == [("if", "-"), ("id", 1), ("relop", "GE"), ("num", "10"), ("then", "-"), ("id", 2),
                ("assgop", "-"), ("id", 2), ("add", "-"), ("num", "2.5E1"), ("semi", "-")], toks
assert table == ["count2", "total"]
ok(f"paper line -> {len(toks)} tokens {toks}")
print("all checks passed")

# Practice checks and paper (new examples)
matches(r"b(a|b)*", ["b", "ba", "bab"], ["", "ab", "a"])
for alt in [r"b(b|a)*"]:
    assert same(alt, r"b(a|b)*")
toks, _ = lex("x>=10;")
assert toks == [("id", 1), ("relop", "GE"), ("num", "10"), ("semi", "-")]
ok("x>=10; is 4 tokens")
assert lex("then")[0] == [("then", "-")] and lex("thenx")[0] == [("id", 1)]
ok("then is a keyword, thenx is one id")
assert {s for s in ["a", "abb", "c", "abab", "ac"] if re.fullmatch(r"ab*|c", s)} == {"a", "abb", "c"}
assert {s for s in ["12", "3.14", ".5", "12.", "6E4", "1E", "1.5E-3"] if re.fullmatch(NUM, s)} == \
    {"12", "3.14", "6E4", "1.5E-3"}
ok("select-all check answers for ab*|c and num")
assert lex("tot#al = 1;", True)[0].count(("ERROR", "#")) == 1
ok("tot#al gives a lexical error at #")
print("extra checks passed")
