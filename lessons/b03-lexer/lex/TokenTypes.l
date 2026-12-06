

%{
 #include<stdio.h>
%}

letter [a-zA-Z]
digit [0-9]
digits {digit}{digit}*
number {digits}(\.{digits})?(E([+-])?{digits})?
id {letter}({letter}|{digits})*
reserved int|float|double|char
opr [-+*/=]
%option noyywrap
%%
"/*"(.|\n)*"*/" {printf("\n%s <comment>",yytext);}
{reserved} {printf("\n%s <Reserved word> ",yytext);}
{id} {printf("\n%s <identifier> ",yytext);}
{digits} {printf("\n%s <integer number> ",yytext);}
{number} {printf("\n%s <floating number> ",yytext);}
{opr} {printf("\n%s <operator>",yytext);}
%%

int main()
{
        printf("Enter a string\n");
        yylex();
        return 0;

}
