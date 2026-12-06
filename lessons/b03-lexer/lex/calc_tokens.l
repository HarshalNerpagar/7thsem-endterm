%{
#include <stdio.h>
#include <stdlib.h>
#define NUM 258
int yylval;
%}
%option noyywrap
%%
[0-9]+    { yylval = atoi(yytext); return NUM; }
[ \t\n]+  ;
.         { return yytext[0]; }
%%
int main(void) {
    int t;
    while ((t = yylex()) != 0) {
        if (t == NUM) printf("NUM(%d) ", yylval);
        else printf("'%c' ", t);
    }
    printf("end\n");
    return 0;
}
