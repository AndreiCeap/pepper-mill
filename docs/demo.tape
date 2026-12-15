# Records docs/demo.gif from one live run: vhs docs/demo.tape   (about 35 API calls, needs a filled-in .env)
Output docs/demo.gif
Set Shell bash
Set Width 1200
Set Height 675
Set FontSize 19
Set Theme "TokyoNight"
Set WindowBar ColorfulRight
Set Padding 20
Set TypingSpeed 25ms
Hide
Type "export PS1='[andrei]> '; pepper() { npm run -s pepper -- $@; }; rm -f *.db; clear" Enter
Show
Type "# THREAT: your user table leaks, and Ana's password is 'sunshine'." Enter
Type "echo sunshine | pepper register ana; echo iloveyou | pepper register bob" Enter
Wait@40s
Type "echo sunshine | pepper login ana" Enter
Wait@30s
Sleep 1s
Type "# DEFENSE: every hash is locked with a pepper that is in 1Claw, not in the database." Enter
Type "pepper theft" Enter
Wait@30s
Sleep 3s
Type "cp users.db stolen.db; pepper rotate" Enter
Wait@40s
Type "echo sunshine | pepper login ana" Enter
Wait@30s
Sleep 1500ms
Type "# RESULT: logins go on. The stolen copy is dead, even for somebody who gets into the app later:" Enter
Type "cp stolen.db users.db; echo sunshine | pepper login ana" Enter
Wait@30s
Sleep 5s
Hide
Type "rm -f *.db" Enter
