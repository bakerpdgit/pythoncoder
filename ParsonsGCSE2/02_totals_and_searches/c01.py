scores = [7, 12, 9, 15, 4]
# start
total = 0
for score in scores:
    total = total + score
average = total / len(scores)
    total = 0 #distractor
# end
print("Total: " + str(total))
print("Average: {:.1f}".format(average))
