%{
#include <string.h>
#include <stdio.h>
int nchar = 0, nword = 0, nline = 0;
int longest = 0;
char longWord[256] = "";
%}
%option noyywrap
%%
\n          {
            nline++;
            nchar++; }
[^ \t\n]+ {
                nword++;
                nchar += yyleng;
             if (yyleng > longest) {
                 longest = yyleng;
                 strncpy(longWord, yytext, sizeof(longWord) - 1);
                 longWord[sizeof(longWord) - 1] = '\0';
             }
         }
.        { nchar++; }
%%
int main(void) {
    yylex();
    printf("Chars\tWords\tLines\n");
    printf("%d\t%d\t%d\n", nchar, nword, nline);
    printf("Longest word is: %s (Length: %d)\n",longWord,longest);
    return 0;
}
