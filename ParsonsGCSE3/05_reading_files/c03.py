file = open("scores.txt", "r")
# start
line = file.readline()
while line != "":
    print(line.split(",")[0].upper())
    line = file.readline()
file.close()
while line == "": #distractor
# end
