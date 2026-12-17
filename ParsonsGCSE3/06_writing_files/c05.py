newScore = int(input("New score: "))
scores = []
file = open("highscores.txt", "r")
# start
for line in file:
    scores.append(int(line.strip()))
file.close()
# end
index = 0
# start
while index < len(scores) and scores[index] >= newScore:
    index = index + 1
scores.insert(index, newScore)
while index < len(scores) and scores[index] <= newScore: #distractor
# end
file = open("highscores.txt", "w")
# start
for score in scores:
    file.write(str(score) + "\n")
file.close()
    file.write(score + "\n") #distractor
# end
print("Position " + str(index + 1))
