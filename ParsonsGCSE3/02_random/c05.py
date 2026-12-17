import random
counts = [0, 0, 0, 0, 0, 0]
# start
for roll in range(60):
    number = random.randint(1, 6)
    counts[number - 1] = counts[number - 1] + 1
for face in range(6):
    print(str(face + 1) + ": " + str(counts[face]))
    counts[number] = counts[number] + 1 #distractor
# end
