%{
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#define YYSTYPE double
int yylex(void);
void yyerror(const char *s);
%}
%token NUM
%%
lines: lines line
   | /* empty */
   ;
line : expr '\n' { printf("Result = %g\n", $1); }
   | '\n'
   | error '\n' { yyerrok; }
   ;
expr : expr '+' term { $$ = $1 + $3; }
   | term
   ;
term : term '*' pow { $$ = $1 * $3; }
   | pow
   ;
pow : pow '^' factor { $$ = pow($1, $3); }
     | factor
     ;
factor : '(' expr ')' { $$ = $2; }
     | NUM            { $$ = $1; }
     ;
%%
void yyerror(const char *s) {
  fprintf(stderr, "Syntax Error: Incorrect expression\n");
}
int main() {
   printf("Enter mathematical expressions:\n");
   yyparse();
   return 0;
}
