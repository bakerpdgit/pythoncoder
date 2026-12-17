total = 0
for player in range(1, 4):
    score = int(input("Score for player " + str(player) + ": "))
    while score < 0 or score > 10:
        print("Scores must be from 0 to 10")
        score = int(input("Score for player " + str(player) + ": "))
    total = total + score
print("Team total: " + str(total))
    while score < 0 and score > 10: #distractor
