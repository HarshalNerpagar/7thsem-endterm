%{
#include <stdio.h>
#include <stdlib.h>
#define YYSTYPE double
#include "y.tab.h"
%}
num   [0-9]+(\.[0-9]+)?
%%
{num} {
        yylval = atof(yytext);
        return NUM;
      }
[ \t] ; /* Skip spaces and tabs */
\n { return '\n'; }
.     { return yytext[0]; }
%%
int yywrap() {
   return 1;
}
