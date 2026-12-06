/*
 * lexer.l
 * -----------------------------------------------------------------------
 * Flex specification for ExprLang.
 *
 * Identifier rule mirrors the classic exercise exactly:
 *      id -> [a-z][0-9]+   (lowercase letter, then one or more digits)
 *
 * Anything alnum-shaped that doesn't match that exact pattern (or a
 * pure digit run for INT_LITERAL) falls through to the catch-all ERROR
 * rule, so output matches lexer_manual.c token-for-token.
 *
 * Build:
 *      flex lexer.l
 *      gcc -o lexer_flex lex.yy.c 
 * Run:
 *      ./lexer_flex sample.txt
 * -----------------------------------------------------------------------
 */

%{
#include <stdio.h>
#include <stdlib.h>

static int error_count = 0;

static void emit(const char *type, const char *lexeme) {
    printf("%-14s line %-4d '%s'\n", type, yylineno, lexeme);
}
%}

%option noyywrap
%option yylineno

DIGIT   [0-9]
LOWER   [a-z]

ID      {LOWER}{DIGIT}+
INT     {DIGIT}+

%%

{ID}        { emit("IDENTIFIER", yytext); }
{INT}       { emit("INT_LITERAL", yytext); }

"+"|"-"|"*"|"/"|"="   { emit("OP", yytext); }
"("|")"|";"           { emit("PUNCT", yytext); }

"//".*      { /* line comment: skip */ }

[ \t\r]+    { /* whitespace: skip */ }
\n          { /* newline: skip, yylineno auto-increments */ }

[a-zA-Z0-9_]+   { emit("ERROR", yytext); error_count++; }
.               { emit("ERROR", yytext); error_count++; }

%%

int main(int argc, char **argv) {
    if (argc > 1) {
        yyin = fopen(argv[1], "r");
        if (!yyin) { perror("fopen"); return 1; }
    }

    yylex();
    emit("EOF", "EOF");

    fprintf(stderr, "\n%d lexical error(s) found.\n", error_count);
    return error_count > 0 ? 1 : 0;
}
