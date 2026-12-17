players = []
file = open("scores.txt", "r")
# start
for line in file:
    fields = line.strip().split(",")
    players.append([fields[0], int(fields[1])])
file.close()
# end
best = 0
# start
for index in range(1, len(players)):
    if players[index][1] > players[best][1]:
        best = index
print("Top scorer: " + players[best][0] + " with " + str(players[best][1]))
    if players[index][1] > best: #distractor
# end
