digit [0-9]
letter [A-Za-z]
%{
int count;
%}
%option noyywrap
%%

{letter}({letter}|{digit})* count++;
%%
int main() {
yylex();

printf("number of identifiers = %d\n", count);
return 0;
}