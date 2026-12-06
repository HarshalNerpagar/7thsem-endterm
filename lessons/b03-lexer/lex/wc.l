%{
#include <stdio.h>
int words = 0;
%}
letter   [a-z]
%option noyywrap
%%
{letter}+   { words++; printf("<word>"); }
[0-9]+      { printf("<NUM>"); }
%%
int main(void) {
    yylex();
    printf("words = %d\n", words);
    return 0;
}
