%option noyywrap
%%
"if"      { printf("IF "); }
"="       { printf("ASSIGN "); }
"=="      { printf("EQ "); }
[a-z]+    { printf("ID "); }
\n        { printf("\n"); }
%%
int main(void) { yylex(); return 0; }
