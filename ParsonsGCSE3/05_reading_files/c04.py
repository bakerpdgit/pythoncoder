file = open("scores.txt", "r")
lines = file.readlines()
file.close()
print(str(len(lines)) + " players")
# start
first = lines[0].split(",")
print("First: " + first[0])
first = lines[1].split(",") #distractor
# end
# start
last = lines[len(lines) - 1].split(",")
print("Last: " + last[0])
last = lines[len(lines)].split(",") #distractor
# end
