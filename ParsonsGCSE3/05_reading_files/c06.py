target = input("Whose score? ")
score = ""
file = open("scores.txt", "r")
# start
for line in file:
    fields = line.strip().split(",")
    if fields[0] == target:
        score = fields[1]
file.close()
    if fields[1] == target: #distractor
# end
# start
if score == "":
    print(target + " is not in the file")
else:
    print(target + " scored " + score)
# end
