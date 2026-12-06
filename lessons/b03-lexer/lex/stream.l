%{
#include <stdio.h>
void emit(const char *type) { printf("<%s, \"%s\", line %d>\n", type, yytext, yylineno); }
%}
%option noyywrap
%option yylineno
%%
"//".*                    ;
"/*"([^*]|"*"+[^*/])*"*"+"/"  ;
[ \t\r\n]+                ;
int|if                    { emit("KEYWORD"); }
[A-Za-z][A-Za-z0-9]*      { emit("ID"); }
[0-9]+                    { emit("INT_LITERAL"); }
"<<="                     { emit("SHL_ASSIGN"); }
"<<"                      { emit("SHL"); }
">="                      { emit("GE"); }
"="                       { emit("ASSIGN"); }
";"                       { emit("SEMI"); }
"("                       { emit("LPAREN"); }
")"                       { emit("RPAREN"); }
.                         { emit("ERROR"); }
%%
int main(void) {
    yylex();
    printf("<EOF, \"\", line %d>\n", yylineno);
    return 0;
}
