%option noyywrap
%%
"<"       { printf("LT "); }
"<="      { printf("LE "); }
[0-9]+    { printf("NUM "); }
\n        { printf("\n"); }
%%
int main(void) { yylex(); return 0; }
