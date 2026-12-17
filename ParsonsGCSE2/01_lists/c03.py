playlist = ["Yellow", "Hello"]
print(playlist)
# start
playlist.append("Valerie")
print(playlist)
playlist.insert(0, "Happy")
print(playlist)
del playlist[1]
print(playlist)
playlist.insert(1, "Happy") #distractor
del playlist[2] #distractor
# end
print("Now playing: " + playlist[0])
