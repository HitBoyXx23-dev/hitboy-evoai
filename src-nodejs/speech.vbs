Option Explicit
Dim voice, stream, text
text = WScript.StdIn.ReadAll
Set voice = CreateObject("SAPI.SpVoice")
Set stream = CreateObject("SAPI.SpFileStream")
stream.Open WScript.Arguments(0), 3, False
Set voice.AudioOutputStream = stream
voice.Speak text, 0
stream.Close
