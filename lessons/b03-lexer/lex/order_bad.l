%option noyywrap
%%
"="       { printf("ASSIGN "); }
"=="      { printf("EQ "); }
[a-z]+    { printf("ID "); }
"if"      { printf("IF "); }
\n        { printf("\n"); }
%%
int main(void) { yylex(); return 0; }
