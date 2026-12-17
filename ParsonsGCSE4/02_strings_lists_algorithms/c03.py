# Leaderboard
players = [["Ava", 32], ["Ben", 47], ["Cai", 18], ["Dee", 47], ["Eli", 51]]
# Bubble sort, highest score first
swapped = True
# start
while swapped:
    swapped = False
    for index in range(len(players) - 1):
        if players[index][1] < players[index + 1][1]:
            temp = players[index]
            players[index] = players[index + 1]
            players[index + 1] = temp
        if players[index][1] <= players[index + 1][1]: #distractor
            players[index + 1] = players[index] #distractor
# end
            swapped = True
# Print the leaderboard
# start
for index in range(len(players)):
    print("{}. {:<5}{:>4}".format(index + 1, players[index][0], players[index][1]))
    print("{}. {:<5}{:>4}".format(index, players[index][0], players[index][1])) #distractor
# end
